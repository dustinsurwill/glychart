import pandas as pd

from .models import HistogramBucket, MealAnalysis

# Window constants (minutes)
PRE_MEAL_WINDOW_MIN = 10  # ±10 min around carb entry for pre-meal BG
POST_MEAL_PEAK_WINDOW_MIN = 180  # 3 hours post-meal for peak BG
BOLUS_MATCH_BEFORE_MIN = 30  # bolus can precede carb entry by up to 30 min
BOLUS_MATCH_AFTER_MIN = 120  # bolus can follow carb entry by up to 120 min


def match_meals(
    bg_df: pd.DataFrame,
    treatments_df: pd.DataFrame,
    days: int = 90,
) -> pd.DataFrame:
    """Returns DataFrame of matched meals with excursion metrics."""
    if treatments_df.empty or bg_df.empty:
        return pd.DataFrame()

    cutoff = bg_df['timestamp'].max() - pd.Timedelta(days=days)
    bg = bg_df[bg_df['timestamp'] >= cutoff].copy()

    carb_entries = treatments_df[(treatments_df['carbs'] > 0) & (treatments_df['timestamp'] >= cutoff)].copy()

    bolus_entries = treatments_df[(treatments_df['insulin'] > 0) & (treatments_df['timestamp'] >= cutoff)].copy()

    if carb_entries.empty:
        return pd.DataFrame()

    rows = []
    for _, meal in carb_entries.iterrows():
        t0 = meal['timestamp']

        # Pre-meal BG: closest reading within ±10 min
        pre_window = bg[
            (bg['timestamp'] >= t0 - pd.Timedelta(minutes=PRE_MEAL_WINDOW_MIN))
            & (bg['timestamp'] <= t0 + pd.Timedelta(minutes=PRE_MEAL_WINDOW_MIN))
        ]
        if pre_window.empty:
            continue
        pre_bg_idx = (pre_window['timestamp'] - t0).abs().idxmin()
        pre_bg = pre_window.loc[pre_bg_idx, 'bg']

        # Post-meal peak: max BG in 3 hours after t0
        post_window = bg[
            (bg['timestamp'] > t0) & (bg['timestamp'] <= t0 + pd.Timedelta(minutes=POST_MEAL_PEAK_WINDOW_MIN))
        ]
        if post_window.empty:
            continue
        peak_bg = float(post_window['bg'].max())
        peak_time = post_window.loc[post_window['bg'].idxmax(), 'timestamp']
        time_to_peak_min = (peak_time - t0).total_seconds() / 60

        # Bolus: nearest insulin entry within −30 to +120 min of t0
        bolus_window = bolus_entries[
            (bolus_entries['timestamp'] >= t0 - pd.Timedelta(minutes=BOLUS_MATCH_BEFORE_MIN))
            & (bolus_entries['timestamp'] <= t0 + pd.Timedelta(minutes=BOLUS_MATCH_AFTER_MIN))
        ]
        if not bolus_window.empty:
            bolus_idx = (bolus_window['timestamp'] - t0).abs().idxmin()
            bolus_ts = bolus_window.loc[bolus_idx, 'timestamp']
            bolus_delay_min = (bolus_ts - t0).total_seconds() / 60  # positive = after finishing meal
            bolus_units = float(bolus_window.loc[bolus_idx, 'insulin'])
        else:
            bolus_delay_min = None
            bolus_units = None

        rows.append(
            {
                'timestamp': t0,
                'carbs': float(meal['carbs']),
                'pre_bg': float(pre_bg),
                'peak_bg': peak_bg,
                'excursion': peak_bg - float(pre_bg),
                'time_to_peak_min': time_to_peak_min,
                'bolus_delay_min': bolus_delay_min,
                'bolus_units': bolus_units,
            }
        )

    return pd.DataFrame(rows)


def compute_excursion_histogram(meals_df: pd.DataFrame) -> list[HistogramBucket]:
    """Buckets: 0-50, 50-100, 100-150, 150-200, 200+."""
    if meals_df.empty:
        buckets_def = [
            ('0–50', 0, 50),
            ('50–100', 50, 100),
            ('100–150', 100, 150),
            ('150–200', 150, 200),
            ('200+', 200, None),
        ]
        return [HistogramBucket(label=lbl, count=0, pct=0.0) for lbl, _, _ in buckets_def]

    excursions = meals_df['excursion'].dropna()
    total = len(excursions)
    buckets_def = [
        ('0–50', 0, 50),
        ('50–100', 50, 100),
        ('100–150', 100, 150),
        ('150–200', 150, 200),
        ('200+', 200, None),
    ]
    result = []
    for label, lo, hi in buckets_def:
        if hi is None:
            count = int((excursions >= lo).sum())
        else:
            count = int(((excursions >= lo) & (excursions < hi)).sum())
        result.append(
            HistogramBucket(
                label=label,
                count=count,
                pct=round(count / total * 100, 1) if total > 0 else 0.0,
            )
        )
    return result


def compute_meal_summary(meals_df: pd.DataFrame) -> dict:
    """Aggregates to MealAnalysis shape."""
    if meals_df.empty:
        return MealAnalysis(
            meal_count=0,
            mean_pre_meal_bg=0.0,
            mean_peak_bg=0.0,
            mean_excursion=0.0,
            median_excursion=0.0,
            mean_time_to_peak_min=0.0,
            mean_bolus_delay_min=0.0,
            pct_excursion_gt50=0.0,
            pct_excursion_gt100=0.0,
            excursion_histogram=compute_excursion_histogram(meals_df),
        ).model_dump()

    exc = meals_df['excursion'].dropna()
    delay = meals_df['bolus_delay_min'].dropna()

    return MealAnalysis(
        meal_count=len(meals_df),
        mean_pre_meal_bg=round(float(meals_df['pre_bg'].mean()), 1),
        mean_peak_bg=round(float(meals_df['peak_bg'].mean()), 1),
        mean_excursion=round(float(exc.mean()), 1) if not exc.empty else 0.0,
        median_excursion=round(float(exc.median()), 1) if not exc.empty else 0.0,
        mean_time_to_peak_min=round(float(meals_df['time_to_peak_min'].mean()), 1),
        mean_bolus_delay_min=round(float(delay.mean()), 1) if not delay.empty else 0.0,
        pct_excursion_gt50=round(float((exc > 50).mean() * 100), 1) if not exc.empty else 0.0,
        pct_excursion_gt100=round(float((exc > 100).mean() * 100), 1) if not exc.empty else 0.0,
        excursion_histogram=compute_excursion_histogram(meals_df),
    ).model_dump()
