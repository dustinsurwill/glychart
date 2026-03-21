from datetime import datetime, timedelta

import pandas as pd

from core.meal_analysis import compute_excursion_histogram, compute_meal_summary, match_meals


def make_bg_around_meal(meal_time, pre_bg=120, peak_bg=220, n_pre=3, n_post=36):
    """Generate BG readings around a meal event."""
    rows = []
    for i in range(n_pre, 0, -1):
        rows.append({'timestamp': meal_time - timedelta(minutes=5 * i), 'bg': pre_bg})
    for i in range(n_post):
        # Simple rise and fall curve
        t_min = i * 5
        if t_min < 60:
            bg = pre_bg + (peak_bg - pre_bg) * (t_min / 60)
        else:
            bg = peak_bg - (peak_bg - pre_bg) * ((t_min - 60) / 120)
        rows.append({'timestamp': meal_time + timedelta(minutes=t_min), 'bg': max(70, bg)})
    return rows


def test_correct_excursion():
    meal_time = datetime(2026, 1, 15, 12, 0)
    bg_rows = make_bg_around_meal(meal_time, pre_bg=120, peak_bg=220)
    bg_df = pd.DataFrame(bg_rows)
    bg_df['timestamp'] = pd.to_datetime(bg_df['timestamp'])

    treatments_df = pd.DataFrame(
        [
            {'timestamp': pd.Timestamp(meal_time), 'carbs': 45.0, 'insulin': 0.0},
            {'timestamp': pd.Timestamp(meal_time + timedelta(minutes=11)), 'carbs': 0.0, 'insulin': 8.0},
        ]
    )

    meals_df = match_meals(bg_df, treatments_df, days=90)
    assert len(meals_df) == 1
    assert abs(meals_df.iloc[0]['excursion'] - 100) < 10  # ~100 mg/dL excursion


def test_missing_bg_excludes_meal():
    """Meal with no BG data nearby should be excluded."""
    meal_time = datetime(2026, 1, 15, 12, 0)
    # BG data only before the meal cutoff (>10 min away)
    bg_df = pd.DataFrame(
        [
            {'timestamp': pd.Timestamp(meal_time - timedelta(minutes=20)), 'bg': 120.0},
            {'timestamp': pd.Timestamp(meal_time + timedelta(hours=4)), 'bg': 110.0},
        ]
    )
    treatments_df = pd.DataFrame(
        [
            {'timestamp': pd.Timestamp(meal_time), 'carbs': 45.0, 'insulin': 0.0},
        ]
    )

    meals_df = match_meals(bg_df, treatments_df, days=90)
    assert len(meals_df) == 0


def test_bolus_delay_sign_convention():
    """Positive delay = bolus after carb entry."""
    meal_time = datetime(2026, 1, 15, 12, 0)
    bg_rows = make_bg_around_meal(meal_time)
    bg_df = pd.DataFrame(bg_rows)
    bg_df['timestamp'] = pd.to_datetime(bg_df['timestamp'])

    bolus_time = meal_time + timedelta(minutes=15)  # 15 min AFTER carb entry
    treatments_df = pd.DataFrame(
        [
            {'timestamp': pd.Timestamp(meal_time), 'carbs': 45.0, 'insulin': 0.0},
            {'timestamp': pd.Timestamp(bolus_time), 'carbs': 0.0, 'insulin': 8.0},
        ]
    )

    meals_df = match_meals(bg_df, treatments_df, days=90)
    assert len(meals_df) == 1
    assert meals_df.iloc[0]['bolus_delay_min'] > 0


def test_excursion_histogram_buckets():
    meals_df = pd.DataFrame({'excursion': [30, 75, 75, 120, 250]})
    hist = compute_excursion_histogram(meals_df)
    assert len(hist) == 5
    labels = [h.label for h in hist]
    assert '0–50' in labels
    assert '200+' in labels


def test_compute_meal_summary_empty():
    result = compute_meal_summary(pd.DataFrame())
    assert result['meal_count'] == 0
