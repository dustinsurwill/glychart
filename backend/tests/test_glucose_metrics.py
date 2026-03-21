from datetime import datetime, timedelta

import pandas as pd

from core.glucose_metrics import compute_full_metrics, compute_gmi, compute_hourly_means, compute_tir


def make_bg(values, start=None):
    if start is None:
        start = datetime(2026, 1, 1)
    timestamps = [start + timedelta(minutes=5 * i) for i in range(len(values))]
    return pd.DataFrame({'timestamp': pd.to_datetime(timestamps), 'bg': values})


def test_gmi_formula():
    # compute_gmi(170.1) ≈ 7.38%
    result = compute_gmi(170.1)
    assert abs(result - 7.38) < 0.1


def test_tir_all_in_range():
    bg = pd.Series([100, 120, 140, 160])
    assert compute_tir(bg) == 1.0


def test_tir_all_out():
    bg = pd.Series([50, 200, 300])
    assert compute_tir(bg) == 0.0


def test_tir_mixed():
    bg = pd.Series([50, 100, 200])  # 1/3 in range
    result = compute_tir(bg)
    assert abs(result - 1 / 3) < 0.01


def test_tir_empty():
    assert compute_tir(pd.Series([], dtype=float)) == 0.0


def test_hourly_means_24_values():
    # Generate data for 2 full days
    bg_df = make_bg([120.0] * (2 * 24 * 12))  # 5-min readings for 2 days
    result = compute_hourly_means(bg_df)
    assert len(result) == 24


def test_hourly_means_none_for_missing_hours():
    # Only have data for 2 specific hours
    now = datetime(2026, 1, 1, 10, 0)  # hour 10
    rows = [
        {'timestamp': now, 'bg': 120.0},
        {'timestamp': now + timedelta(hours=5), 'bg': 130.0},
    ]
    bg_df = pd.DataFrame(rows)
    bg_df['timestamp'] = pd.to_datetime(bg_df['timestamp'])
    result = compute_hourly_means(bg_df)
    assert len(result) == 24
    assert result[10] is not None
    assert result[15] is not None
    # Hour 0 should be None
    assert result[0] is None


def test_compute_full_metrics_structure(bg_df):
    result = compute_full_metrics(bg_df, days=30)
    required_keys = [
        'mean_bg',
        'gmi',
        'std_dev',
        'tir_pct',
        'tbr_lt70_pct',
        'tar_gt180_pct',
        'reading_count',
        'hourly_means',
        'weekly_trend',
    ]
    for key in required_keys:
        assert key in result


def test_compute_full_metrics_ranges(bg_df):
    result = compute_full_metrics(bg_df, days=30)
    assert 0 <= result['tir_pct'] <= 100
    assert 5 <= result['gmi'] <= 15
    assert result['reading_count'] > 0
