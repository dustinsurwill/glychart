# Phase 1 — Parser and glucose metrics engine

**Goal:** A working Python module that accepts an xDrip ZIP file and outputs all glucose metrics and meal analysis to stdout/JSON. No web server yet — validate everything with pytest and a CLI runner.

**Estimated time:** ~1 week  
**Deliverable:** `backend/` with passing tests and `python cli.py <path-to-export.zip>` working

---

## Tasks

### 1.1 Project scaffold

```
backend/
├── main.py               # empty FastAPI stub (just for later)
├── cli.py                # entry point: python cli.py export.zip [--days 90]
├── core/
│   ├── __init__.py
│   ├── parser.py
│   ├── glucose_metrics.py
│   ├── meal_analysis.py
│   └── models.py
├── tests/
│   ├── conftest.py       # shared fixtures — load sample export
│   ├── test_parser.py
│   ├── test_glucose_metrics.py
│   └── test_meal_analysis.py
└── requirements.txt
```

**requirements.txt:**
```
fastapi>=0.111
uvicorn[standard]>=0.29
pandas>=2.2
numpy>=1.26
python-multipart>=0.0.9
pydantic>=2.7
pytest>=8.2
pytest-cov
```

---

### 1.2 `core/parser.py`

**Responsibilities:**
- Accept a file path (ZIP or raw SQLite) or a `BytesIO` object
- Extract `export.db` from ZIP in memory using `zipfile.ZipFile`
- Write to a named temp file (sqlite3 needs a path, not a stream)
- Open with `sqlite3.connect()`, read the three key tables into DataFrames
- Return a `ParsedExport` dataclass

**Key implementation notes:**
- Filter `BgReadings.calculated_value > 0` immediately
- Convert all timestamps with `pd.to_datetime(col, unit='ms')`
- Sort all DataFrames by timestamp ascending
- The ZIP may contain CSVs alongside the SQLite — find the `.db` file by extension, not by name
- Wrap sqlite3 operations in a context manager and clean up the temp file in a `finally` block

**Interface:**
```python
@dataclass
class ParsedExport:
    bg: pd.DataFrame          # columns: timestamp, bg
    treatments: pd.DataFrame  # columns: timestamp, insulin, carbs
    calibrations: pd.DataFrame
    date_range: tuple[datetime, datetime]
    reading_count: int

def parse_export(source: str | Path | BytesIO) -> ParsedExport:
    ...
```

**Tests (`test_parser.py`):**
- Happy path: parses a synthetic export ZIP, returns correct shape
- Date range matches the data written into the test fixture
- BG values all > 0
- Timestamps are datetime64, sorted ascending
- Handles missing optional tables gracefully (Calibration may be empty)

---

### 1.3 `core/glucose_metrics.py`

**Responsibilities:** All standard AGP/ambulatory glucose profile calculations.

**Functions to implement:**

```python
def compute_tir(bg: pd.Series, low=70, high=180) -> float:
    """Returns fraction (0–1) of readings in [low, high]."""

def compute_gmi(mean_bg: float) -> float:
    """GMI(%) = 3.31 + 0.02392 × mean_bg_mgdl. Source: Bergenstal 2018."""

def compute_hourly_means(bg_df: pd.DataFrame) -> list[float]:
    """24-element list, index = hour of day, value = mean BG."""

def compute_weekly_trend(bg_df: pd.DataFrame) -> list[dict]:
    """
    Returns list of dicts: {week_start: str, mean_bg: float, gmi: float,
    tir: float, tar: float, tbr: float}
    Sorted ascending by week_start.
    """

def compute_quarterly_trend(bg_df: pd.DataFrame) -> list[dict]:
    """Same shape as weekly_trend but grouped by quarter."""

def compute_full_metrics(bg_df: pd.DataFrame, days: int = 90) -> dict:
    """
    Main entry point. Filters to last `days` days, runs all calculations.
    Returns a dict matching GlucoseMetrics pydantic model.
    """
```

**TIR zone definitions (standard AGP):**
| Zone | Range | Target |
|------|-------|--------|
| Very low | < 54 | < 1% |
| Low | 54–69 | < 4% |
| In range | 70–180 | > 70% |
| High | 181–250 | < 25% |
| Very high | > 250 | < 5% |

**Tests:**
- `compute_gmi(154.0)` → approximately 7.0% (Bergenstal 2018 formula)
- `compute_tir` with known synthetic data
- `compute_hourly_means` returns exactly 24 values
- Hours with no data return `None`, not 0 (caller handles display)

---

### 1.4 `core/meal_analysis.py`

**Responsibilities:** Match carb entries to bolus entries, compute postprandial excursions.

**Matching logic:**
- For each carb entry at time `t0` (= end of meal, not start):
  - Pre-meal BG: closest reading within ±10 minutes of `t0`
  - Post-meal peak: max BG in the 3 hours following `t0`
  - Bolus: nearest insulin entry within −30 to +120 minutes of `t0`
  - Bolus delay: `bolus.timestamp − t0` in minutes (positive = after finishing eating)
- Exclude meals where pre-meal or post-meal BG data is missing

`bolus_delay_min` is `bolus.timestamp − carb_entry.timestamp`. Its sign depends on the user's logging convention (see `logs_carbs_at_meal_end` in the settings model). Negative = pre-bolus. Positive = post-meal bolus.

**Functions:**
```python
def match_meals(
    bg_df: pd.DataFrame,
    treatments_df: pd.DataFrame,
    days: int = 90
) -> pd.DataFrame:
    """Returns DataFrame of matched meals with excursion metrics."""

def compute_meal_summary(meals_df: pd.DataFrame) -> dict:
    """Aggregates to MealAnalysis pydantic model shape."""

def compute_excursion_histogram(meals_df: pd.DataFrame) -> list[dict]:
    """Buckets: 0-50, 50-100, 100-150, 150-200, 200+. Returns count per bucket."""
```

**Tests:**
- With synthetic meal+BG data: correct excursion calculation
- Missing BG data around a meal → excluded from results, not errored
- Bolus delay sign convention: positive = bolus after carb entry

---

### 1.5 `cli.py`

```python
#!/usr/bin/env python3
"""
Usage: python cli.py <export.zip> [--days 90]
Prints a summary of glucose metrics and top settings flags to stdout.
"""
import argparse, json, sys
from pathlib import Path
from core.parser import parse_export
from core.glucose_metrics import compute_full_metrics
from core.meal_analysis import match_meals, compute_meal_summary

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('export', type=Path)
    parser.add_argument('--days', type=int, default=90)
    parser.add_argument('--json', action='store_true', help='Output as JSON')
    args = parser.parse_args()

    export = parse_export(args.export)
    metrics = compute_full_metrics(export.bg, days=args.days)
    meals_df = match_meals(export.bg, export.treatments, days=args.days)
    meal_summary = compute_meal_summary(meals_df)

    if args.json:
        print(json.dumps({**metrics, 'meals': meal_summary}, default=str, indent=2))
    else:
        # Human-readable summary
        print(f"Period: last {args.days} days")
        print(f"Mean BG:  {metrics['mean_bg']:.0f} mg/dL")
        print(f"GMI:      {metrics['gmi']:.1f}%")
        print(f"TIR:      {metrics['tir_pct']:.1f}%")
        print(f"TAR >180: {metrics['tar_pct']:.1f}%")
        print(f"TBR <70:  {metrics['tbr_pct']:.1f}%")
        print()
        print(f"Meals analyzed: {meal_summary['meal_count']}")
        print(f"Mean excursion: +{meal_summary['mean_excursion']:.0f} mg/dL")
        print(f"Mean bolus delay (after finishing meal): {meal_summary['mean_bolus_delay_min']:.0f} min")

if __name__ == '__main__':
    main()
```

---

## Definition of done

- [ ] `pytest --cov=core tests/` passes with >80% coverage
- [ ] `python cli.py /path/to/export.zip` prints correct output matching known values from manual analysis
- [ ] `python cli.py /path/to/export.zip --json` produces valid JSON
- [ ] No files written to disk except the temp SQLite file (cleaned up on exit)
