import pandas as pd

from core.models import PumpSettings
from core.settings_checker import (
    check_basal_drift,
    check_bolus_timing,
    check_dia,
    check_icr,
    check_isf,
    check_target_bg,
    run_settings_check,
)

DEFAULT_SETTINGS = PumpSettings(
    basal_u_hr=1.6,
    isf=30.0,
    icr=5.5,
    tdd_u_day=73.0,
    dia_hours=5.0,
    target_bg=110.0,
    insulin_type='lyumjev',
    pump_model='tslim_x2',
)


def test_isf_too_conservative():
    flag = check_isf(DEFAULT_SETTINGS)
    assert flag is not None
    assert flag.severity == 'action'
    assert flag.field == 'isf'
    assert '1700' in flag.formula


def test_isf_ok():
    settings = DEFAULT_SETTINGS.model_copy(update={'isf': 23.0})
    flag = check_isf(settings)
    assert flag is None


def test_icr_aggressive():
    flag = check_icr(DEFAULT_SETTINGS)
    assert flag is not None
    assert flag.severity == 'info'
    assert flag.field == 'icr'


def test_icr_ok():
    settings = DEFAULT_SETTINGS.model_copy(update={'icr': 7.0})
    flag = check_icr(settings)
    assert flag is None


def test_dia_locked_on_x2():
    flag = check_dia(DEFAULT_SETTINGS)
    assert flag is not None
    assert flag.locked is True
    assert flag.severity == 'info'


def test_dia_unlocked_on_other_pump():
    settings = DEFAULT_SETTINGS.model_copy(update={'pump_model': 'twiist'})
    flag = check_dia(settings)
    assert flag is not None
    assert flag.locked is False
    assert flag.severity == 'warning'


def test_target_bg_locked():
    flag = check_target_bg(DEFAULT_SETTINGS)
    assert flag is not None
    assert flag.locked is True
    assert flag.severity == 'info'


def test_run_settings_check_returns_sorted():
    flags = run_settings_check(DEFAULT_SETTINGS)
    severities = [f.severity for f in flags]
    order = {'action': 0, 'warning': 1, 'info': 2}
    assert severities == sorted(severities, key=lambda s: order[s])


def test_basal_drift_insufficient_data():
    # Less than 14 days — should return None
    bg_df = pd.DataFrame(
        {
            'timestamp': pd.date_range('2026-03-10', periods=5, freq='5min'),
            'bg': [120.0] * 5,
        }
    )
    flag = check_basal_drift(bg_df, DEFAULT_SETTINGS)
    assert flag is None


def test_bolus_timing_positive_delay():
    meals_df = pd.DataFrame({'bolus_delay_min': [10, 12, 8, 15, 11, 9, 13, 7, 14, 10]})
    flag = check_bolus_timing(meals_df)
    assert flag is not None
    assert flag.severity == 'warning'
