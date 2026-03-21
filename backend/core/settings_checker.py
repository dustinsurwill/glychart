import numpy as np
import pandas as pd

from .models import Flag, PumpSettings

# Thresholds (configurable at module top)
ISF_RULE_CONSTANT = 1700
ISF_LYUMJEV_ALT_CONSTANT = 1800
ISF_CONSERVATIVE_THRESHOLD = 1.15  # >15% more conservative than rule
ICR_RULE_CONSTANT = 500
ICR_AGGRESSIVE_THRESHOLD = 0.85  # >15% more aggressive than rule
BASAL_DRIFT_THRESHOLD_MG_DL_HR = 10.0
TIMING_MIN_DAYS = 14  # minimum days of data needed for data-driven rules

INSULIN_DIA = {
    'lyumjev': (3.0, 4.0),
    'fiasp': (3.0, 4.5),
    'humalog': (4.0, 5.0),
    'novolog': (4.0, 5.0),
}

LOCKED_PUMPS_DIA = {'tslim_x2', 'mobi'}
LOCKED_PUMPS_TARGET = {'tslim_x2', 'mobi'}

SEVERITY_ORDER = {'action': 0, 'warning': 1, 'info': 2}


def check_isf(settings: PumpSettings) -> Flag | None:
    expected_isf = ISF_RULE_CONSTANT / settings.tdd_u_day
    expected_isf_1800 = ISF_LYUMJEV_ALT_CONSTANT / settings.tdd_u_day

    if settings.isf <= expected_isf * ISF_CONSERVATIVE_THRESHOLD:
        return None

    pct_off = round((settings.isf / expected_isf - 1) * 100)
    formula = f'1700 / TDD = 1700 / {settings.tdd_u_day:.0f} = {expected_isf:.0f}'
    if settings.insulin_type == 'lyumjev':
        formula += f'\n1800 / TDD (Lyumjev alt) = {expected_isf_1800:.0f}'

    return Flag(
        severity='action',
        field='isf',
        title='ISF may be too conservative',
        detail=(
            f'Your configured ISF of 1:{settings.isf:.0f} means each unit of insulin is expected '
            f'to drop your BG by {settings.isf:.0f} mg/dL. Based on your pump-reported TDD of '
            f'{settings.tdd_u_day:.0f} U/day, the 1700 rule estimates your actual sensitivity at '
            f'1:{expected_isf:.0f}. This means your correction boluses'
            + (" — and your pump's auto-corrections —" if settings.uses_aps else ' —')
            + f' may be approximately {pct_off:.0f}% weaker than your physiology '
            f"warrants, contributing to sustained highs after meals and corrections that don't fully land."
        ),
        formula=formula,
        suggestion=f'Consider tightening ISF toward 1:{expected_isf:.0f}–1:{expected_isf_1800:.0f}.',
        locked=False,
    )


def check_icr(settings: PumpSettings) -> Flag | None:
    expected_icr = ICR_RULE_CONSTANT / settings.tdd_u_day

    if settings.icr >= expected_icr * ICR_AGGRESSIVE_THRESHOLD:
        return None

    pct_off = round((1 - settings.icr / expected_icr) * 100)
    return Flag(
        severity='info',
        field='icr',
        title='ICR is more aggressive than the 500 rule suggests',
        detail=(
            f'Your ICR of 1:{settings.icr:.1f} is {pct_off:.0f}% more aggressive than the '
            f'500 rule estimate of 1:{expected_icr:.1f} for your TDD. This is within the normal '
            f'range of individual variation. Note that an aggressive ICR combined with an '
            f'eat-then-bolus pattern can cause late hypoglycemia as food absorption ends '
            f'while insulin is still peaking.'
        ),
        formula=f'500 / TDD = 500 / {settings.tdd_u_day:.0f} = {expected_icr:.1f}',
        suggestion=None,
        locked=False,
    )


def check_dia(settings: PumpSettings) -> Flag | None:
    insulin_dia = INSULIN_DIA.get(settings.insulin_type)
    if insulin_dia is None:
        return None

    dia_min, dia_max = insulin_dia
    if settings.dia_hours <= dia_max:
        return None

    locked = settings.pump_model in LOCKED_PUMPS_DIA
    severity = 'info' if locked else 'warning'
    lock_note = ' This setting is locked on the t:slim X2 and cannot be changed.' if locked else ''

    return Flag(
        severity=severity,
        field='dia_hours',
        title=f'DIA mismatch: {settings.insulin_type.capitalize()} clears faster than configured',
        detail=(
            f"{settings.insulin_type.capitalize()}'s actual duration of action is approximately "
            f'{dia_min:.0f}–{dia_max:.0f} hours. Your pump is configured with a {settings.dia_hours:.0f}-hour DIA. '
            f'This causes the algorithm to assume insulin is still active 1–2 hours after it has '
            f"actually cleared, creating 'phantom IOB' that reduces subsequent meal boluses. "
            f'For a typical 12U meal bolus, this phantom IOB can reduce your next meal dose by '
            f'1.8–2.4U if meals are 3–4 hours apart.{lock_note}'
        ),
        formula=None,
        suggestion=None
        if locked
        else f'Set DIA to {dia_min:.0f}–{dia_max:.0f} hours to match {settings.insulin_type.capitalize()} pharmacokinetics.',
        locked=locked,
    )


def check_target_bg(settings: PumpSettings) -> Flag | None:
    locked = settings.pump_model in LOCKED_PUMPS_TARGET
    if not locked:
        return None  # only surface this for pumps where it can't be changed
    return Flag(
        severity='info',
        field='target_bg',
        title=f'Target BG is fixed at {settings.target_bg:.0f} mg/dL on this pump',
        detail=(
            f'Your pump target of {settings.target_bg:.0f} mg/dL is fixed by the manufacturer '
            f'and cannot be adjusted. Some newer systems support lower targets (e.g. 87 mg/dL on the twiist), '
            f'which shifts the algorithm toward tighter control.'
        ),
        formula=None,
        suggestion='Consider this when evaluating future pump upgrades.',
        locked=True,
    )


def check_basal_drift(bg_df: pd.DataFrame, settings: PumpSettings) -> Flag | None:
    """Checks BG slope during 2–4am window across nights."""
    if bg_df.empty:
        return None

    date_range_days = (bg_df['timestamp'].max() - bg_df['timestamp'].min()).days
    if date_range_days < TIMING_MIN_DAYS:
        return None

    bg = bg_df.copy()
    bg['date'] = bg['timestamp'].dt.date
    bg['hour'] = bg['timestamp'].dt.hour

    night_bg = bg[bg['hour'].isin([2, 3])]
    if night_bg.empty:
        return None

    slopes = []
    for date, group in night_bg.groupby('date'):
        if len(group) < 3:
            continue
        t_seconds = (group['timestamp'] - group['timestamp'].min()).dt.total_seconds().values
        bg_vals = group['bg'].values
        if t_seconds.std() == 0:
            continue
        # Linear regression slope in mg/dL per hour
        slope_per_sec = np.polyfit(t_seconds, bg_vals, 1)[0]
        slopes.append(slope_per_sec * 3600)

    if not slopes:
        return None

    median_slope = float(np.median(slopes))

    if abs(median_slope) <= BASAL_DRIFT_THRESHOLD_MG_DL_HR:
        return Flag(
            severity='info',
            field='basal_u_hr',
            title='Basal appears well-calibrated',
            detail=(
                f'Overnight BG (2–4am, minimal meal/bolus interference) shows a median drift of '
                f'{median_slope:+.1f} mg/dL/hr — essentially flat. Your current basal of '
                f'{settings.basal_u_hr} U/hr appears appropriate.'
            ),
            formula=None,
            suggestion=None,
            locked=False,
        )
    elif median_slope > BASAL_DRIFT_THRESHOLD_MG_DL_HR:
        return Flag(
            severity='warning',
            field='basal_u_hr',
            title='Overnight BG trending up — basal may be too low',
            detail=(
                f'Overnight BG (2–4am) shows a median rise of {median_slope:+.1f} mg/dL/hr. '
                f'Sustained upward drift during this window — when meal and bolus effects are minimal — '
                f'suggests your basal rate may need to be increased.'
            ),
            formula=None,
            suggestion=f'Consider increasing basal above {settings.basal_u_hr} U/hr and re-evaluating after 1–2 weeks.',
            locked=False,
        )
    else:
        return Flag(
            severity='warning',
            field='basal_u_hr',
            title='Overnight BG trending down — basal may be too high',
            detail=(
                f'Overnight BG (2–4am) shows a median drop of {median_slope:.1f} mg/dL/hr. '
                f'Sustained downward drift during this window suggests your basal rate may be too high.'
            ),
            formula=None,
            suggestion=f'Consider reducing basal below {settings.basal_u_hr} U/hr and re-evaluating.',
            locked=False,
        )


def check_bolus_timing(meals_df: pd.DataFrame, settings: PumpSettings | None = None) -> Flag | None:
    """Flags if median bolus delay > 0 minutes."""
    if meals_df.empty:
        return None

    delay_series = meals_df['bolus_delay_min'].dropna()
    if len(delay_series) < 5:
        return None

    median_delay = float(delay_series.median())
    if median_delay <= 0:
        return None

    insulin_type = settings.insulin_type if settings else 'unknown'
    logs_at_end = settings.logs_carbs_at_meal_end if settings else True

    INSULIN_ONSET = {'lyumjev': 15, 'fiasp': 15, 'humalog': 30, 'novolog': 30}
    onset = INSULIN_ONSET.get(insulin_type, 20)

    head_start = median_delay + onset

    if logs_at_end:
        timing_context = f'Since carbs are logged at the end of the meal, this means {insulin_type.capitalize()} (onset ~{onset} min) starts acting approximately {head_start:.0f} minutes after your last bite, while food absorption begins immediately.'
        suggestion = 'Try bolusing when you sit down to eat rather than after finishing.'
    else:
        timing_context = f'Your median bolus is logged {median_delay:.0f} minutes after logging carbs. With {insulin_type.capitalize()} onset ~{onset} min, insulin action starts approximately {head_start:.0f} minutes after your carb entry, while food absorption has already begun.'
        suggestion = f'Consider pre-bolusing {onset}–30 minutes before eating to better align insulin action with glucose absorption.'

    return Flag(
        severity='warning',
        field='bolus_timing',
        title='Post-meal bolusing creates a glucose absorption head start',
        detail=(f'Your median bolus is logged {median_delay:.0f} minutes after your carb entry. {timing_context}'),
        formula=f'Head start = bolus delay ({median_delay:.0f} min) + insulin onset (~{onset} min) = {head_start:.0f} min',
        suggestion=suggestion,
        locked=False,
    )


def run_settings_check(
    settings: PumpSettings,
    bg_df: pd.DataFrame | None = None,
    meals_df: pd.DataFrame | None = None,
) -> list[Flag]:
    """Run all rules and return flags sorted by severity."""
    flags = []

    for check_fn in [check_isf, check_icr, check_dia, check_target_bg]:
        result = check_fn(settings)
        if result is not None:
            flags.append(result)

    if bg_df is not None and not bg_df.empty:
        result = check_basal_drift(bg_df, settings)
        if result is not None:
            flags.append(result)

    if meals_df is not None and not meals_df.empty:
        result = check_bolus_timing(meals_df, settings)
        if result is not None:
            flags.append(result)

    flags.sort(key=lambda f: SEVERITY_ORDER[f.severity])
    return flags
