from datetime import datetime, timedelta

import numpy as np
import pandas as pd
import pytest

from core.parser import ParsedExport


def make_bg_df(n_days=30, readings_per_day=288, mean_bg=150, std_bg=30):
    """Generate synthetic BG data."""
    now = datetime(2026, 3, 19, 12, 0, 0)
    start = now - timedelta(days=n_days)
    timestamps = pd.date_range(start, now, periods=n_days * readings_per_day)
    rng = np.random.default_rng(42)
    bg_values = np.clip(rng.normal(mean_bg, std_bg, len(timestamps)), 40, 400)
    return pd.DataFrame({'timestamp': timestamps, 'bg': bg_values})


def make_treatments_df(n_meals=60, start_date=None):
    """Generate synthetic treatments with meals and boluses."""
    if start_date is None:
        start_date = datetime(2026, 2, 17, 12, 0, 0)
    rows = []
    for i in range(n_meals):
        meal_time = start_date + timedelta(days=i // 3, hours=6 * (i % 3))
        # Carb entry (end of meal)
        rows.append({'timestamp': meal_time, 'carbs': 45.0, 'insulin': 0.0})
        # Bolus ~11 min after
        bolus_time = meal_time + timedelta(minutes=11)
        rows.append({'timestamp': bolus_time, 'carbs': 0.0, 'insulin': 8.0})
    df = pd.DataFrame(rows)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    return df.sort_values('timestamp').reset_index(drop=True)


@pytest.fixture
def bg_df():
    return make_bg_df()


@pytest.fixture
def treatments_df():
    return make_treatments_df()


@pytest.fixture
def parsed_export(bg_df, treatments_df):
    return ParsedExport(
        bg=bg_df,
        treatments=treatments_df,
        calibrations=pd.DataFrame(columns=['timestamp', 'bg', 'estimate_bg_at_time_of_calibration']),
        date_range=(bg_df['timestamp'].min().to_pydatetime(), bg_df['timestamp'].max().to_pydatetime()),
        reading_count=len(bg_df),
    )
