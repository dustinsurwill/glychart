import pandas as pd

from .models import DailyPoint, QuarterlyPoint, WeeklyPoint

# TIR zone boundaries (standard AGP)
VERY_LOW = 54
LOW = 70
HIGH = 180
VERY_HIGH = 250


def compute_tir(bg: pd.Series, low: float = LOW, high: float = HIGH) -> float:
    """Returns fraction (0–1) of readings in [low, high]."""
    if bg.empty:
        return 0.0
    return float(((bg >= low) & (bg <= high)).mean())


def compute_gmi(mean_bg: float) -> float:
    """GMI(%) = 3.31 + 0.02392 × mean_bg_mgdl. Source: Bergenstal 2018."""
    return 3.31 + 0.02392 * mean_bg


def compute_hourly_means(bg_df: pd.DataFrame) -> list[float | None]:
    """24-element list, index = hour of day, value = mean BG. None if no data."""
    bg_df = bg_df.copy()
    bg_df['hour'] = bg_df['timestamp'].dt.hour
    grouped = bg_df.groupby('hour')['bg'].mean()
    return [float(grouped[h]) if h in grouped.index else None for h in range(24)]


def compute_hourly_stats(bg_df: pd.DataFrame) -> dict:
    """Returns mean, median, p25, p75 per hour. None for hours with no data."""
    bg_df = bg_df.copy()
    bg_df['hour'] = bg_df['timestamp'].dt.hour
    means, medians, p25s, p75s = [], [], [], []
    for h in range(24):
        group = bg_df[bg_df['hour'] == h]['bg']
        if group.empty:
            means.append(None)
            medians.append(None)
            p25s.append(None)
            p75s.append(None)
        else:
            means.append(round(float(group.mean()), 1))
            medians.append(round(float(group.median()), 1))
            p25s.append(round(float(group.quantile(0.25)), 1))
            p75s.append(round(float(group.quantile(0.75)), 1))
    return {'means': means, 'medians': medians, 'p25': p25s, 'p75': p75s}


def compute_weekly_trend(bg_df: pd.DataFrame) -> list[WeeklyPoint]:
    """List of WeeklyPoint sorted ascending by week_start."""
    if bg_df.empty:
        return []
    bg_df = bg_df.copy()
    bg_df['week'] = bg_df['timestamp'].dt.to_period('W')
    results = []
    for week, group in bg_df.groupby('week'):
        bg = group['bg']
        mean_bg = float(bg.mean())
        results.append(
            WeeklyPoint(
                week_start=str(week.start_time.date()),
                mean_bg=round(mean_bg, 1),
                gmi=round(compute_gmi(mean_bg), 2),
                tir=round(compute_tir(bg) * 100, 1),
                tar=round(float((bg > HIGH).mean() * 100), 1),
                tbr=round(float((bg < LOW).mean() * 100), 1),
            )
        )
    results.sort(key=lambda x: x.week_start)
    return results


def compute_quarterly_trend(bg_df: pd.DataFrame) -> list[QuarterlyPoint]:
    """List of QuarterlyPoint sorted ascending."""
    if bg_df.empty:
        return []
    bg_df = bg_df.copy()
    bg_df['quarter'] = bg_df['timestamp'].dt.to_period('Q')
    results = []
    for quarter, group in bg_df.groupby('quarter'):
        bg = group['bg']
        mean_bg = float(bg.mean())
        results.append(
            QuarterlyPoint(
                quarter=str(quarter),
                mean_bg=round(mean_bg, 1),
                gmi=round(compute_gmi(mean_bg), 2),
                tir=round(compute_tir(bg) * 100, 1),
                tar=round(float((bg > HIGH).mean() * 100), 1),
                tbr=round(float((bg < LOW).mean() * 100), 1),
            )
        )
    results.sort(key=lambda x: x.quarter)
    return results


def compute_daily_trend(bg_df: pd.DataFrame) -> list[DailyPoint]:
    """Day-by-day breakdown. Assumes bg_df is already filtered to desired period."""
    if bg_df.empty:
        return []
    df = bg_df.copy()
    df['date'] = df['timestamp'].dt.date
    results = []
    for date, group in df.groupby('date'):
        bg = group['bg']
        mean_bg = float(bg.mean())
        results.append(
            DailyPoint(
                date=str(date),
                mean_bg=round(mean_bg, 1),
                tir=round(compute_tir(bg) * 100, 1),
                tar=round(float((bg > HIGH).mean() * 100), 1),
                tbr=round(float((bg < LOW).mean() * 100), 1),
                reading_count=len(bg),
            )
        )
    results.sort(key=lambda x: x.date)
    return results


def _hourly(bg_df: pd.DataFrame) -> dict:
    stats = compute_hourly_stats(bg_df)
    return {
        'hourly_means': stats['means'],
        'hourly_medians': stats['medians'],
        'hourly_p25': stats['p25'],
        'hourly_p75': stats['p75'],
    }


def compute_full_metrics(bg_df: pd.DataFrame, days: int = 90) -> dict:
    """Filter to last `days` days, run all calculations."""
    if bg_df.empty:
        raise ValueError('No BG data provided')

    cutoff = bg_df['timestamp'].max() - pd.Timedelta(days=days)
    filtered = bg_df[bg_df['timestamp'] >= cutoff].copy()

    if filtered.empty:
        raise ValueError(f'No data in last {days} days')

    bg = filtered['bg']
    mean_bg = float(bg.mean())

    return {
        'days': days,
        'mean_bg': round(mean_bg, 1),
        'gmi': round(compute_gmi(mean_bg), 2),
        'std_dev': round(float(bg.std()), 1),
        'tir_pct': round(compute_tir(bg) * 100, 1),
        'tbr_lt70_pct': round(float((bg < LOW).mean() * 100), 1),
        'tbr_lt54_pct': round(float((bg < VERY_LOW).mean() * 100), 1),
        'tar_gt180_pct': round(float((bg > HIGH).mean() * 100), 1),
        'tar_gt250_pct': round(float((bg > VERY_HIGH).mean() * 100), 1),
        'reading_count': len(filtered),
        **_hourly(filtered),
        'daily_trend': [d.model_dump() for d in compute_daily_trend(filtered)],
        'weekly_trend': [w.model_dump() for w in compute_weekly_trend(filtered)],
        'quarterly_trend': [q.model_dump() for q in compute_quarterly_trend(filtered)],
    }
