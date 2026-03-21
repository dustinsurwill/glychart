# Phase 2 — Settings checker

**Goal:** A rules engine that takes pump settings + parsed export data and returns structured flags with explanations and suggestions.

**Estimated time:** ~3 days
**Deliverable:** `core/settings_checker.py` with tests, wired into `cli.py --check-settings`

---

## Pump settings model

```python
from pydantic import BaseModel
from typing import Literal

class PumpSettings(BaseModel):
    basal_u_hr: float          # e.g. 1.0
    isf: float                 # 1:X — store X. e.g. 40
    icr: float                 # 1:X — store X. e.g. 10
    tdd_u_day: float           # pump-reported TDD. e.g. 40.0
    dia_hours: float           # as configured. e.g. 4.0
    target_bg: float           # mg/dL. e.g. 100.0
    insulin_type: Literal['lyumjev', 'humalog', 'novolog', 'fiasp']
    pump_model: Literal['tslim_x2', 'mobi', 'twiist', 'ilet', '780g'] = 'tslim_x2'
```

## Flag model

```python
from typing import Literal

class Flag(BaseModel):
    severity: Literal['info', 'warning', 'action']
    field: str          # which setting is flagged, e.g. 'isf'
    title: str          # short label, e.g. 'ISF may be too conservative'
    detail: str         # explanation paragraph — use clinical reasoning
    formula: str | None # formula used, e.g. '1700 / TDD = 1700 / 40 = 42'
    suggestion: str | None  # concrete suggestion or None if informational only
    locked: bool        # True if this setting cannot be changed on current pump
```

## Rules to implement

### Rule 1 — ISF vs 1700 rule
```python
expected_isf = 1700 / settings.tdd_u_day  # for most insulins
# Lyumjev: some practitioners use 1800 rule — flag both
expected_isf_1800 = 1800 / settings.tdd_u_day

if settings.isf > expected_isf * 1.15:  # >15% more conservative than rule
    severity = 'action'
```

**Detail to include in flag:** "Your configured ISF of 1:{isf} means each unit of insulin is expected to drop your BG by {isf} mg/dL. Based on your pump-reported TDD of {tdd}U/day, the 1700 rule estimates your actual sensitivity at 1:{expected:.0f}. This means your correction boluses — and your pump's auto-corrections — may be approximately {pct:.0f}% weaker than your physiology warrants, contributing to sustained highs after meals and corrections that don't fully land."

### Rule 2 — ICR vs 500 rule
```python
expected_icr = 500 / settings.tdd_u_day

if settings.icr < expected_icr * 0.85:  # >15% more aggressive than rule
    severity = 'info'
```

**Detail:** Note that aggressive ICR combined with eat-then-bolus pattern can cause late hypoglycemia as food absorption ends while insulin is still peaking.

### Rule 3 — DIA mismatch for fast insulins
```python
INSULIN_DIA = {
    'lyumjev': (3.0, 4.0),   # (min_hours, max_hours)
    'fiasp':   (3.0, 4.5),
    'humalog': (4.0, 5.0),
    'novolog': (4.0, 5.0),
}

insulin_dia_min, insulin_dia_max = INSULIN_DIA[settings.insulin_type]
if settings.dia_hours > insulin_dia_max:
    if settings.pump_model in ['tslim_x2', 'mobi']:
        severity = 'info'
        locked = True
    else:
        severity = 'warning'
        locked = False
```

**Detail:** "{insulin}'s actual duration of action is approximately {min}–{max} hours. Your pump is configured with a {dia}-hour DIA. This causes the algorithm to assume insulin is still active 1–2 hours after it has actually cleared, creating 'phantom IOB' that reduces subsequent meal boluses." For locked pumps, note that the setting cannot be changed.

### Rule 4 — Target BG
```python
if settings.pump_model in ['tslim_x2', 'mobi']:
    # Always flag as informational — it's locked
    severity = 'info'
    locked = True
```

**Detail:** Note the target lock and what alternatives exist on other pumps.

### Rule 5 — Overnight basal drift (data-driven)
```python
def check_basal_drift(bg_df: pd.DataFrame, settings: PumpSettings) -> Flag | None:
    """
    Checks BG slope during 2–4am window (lowest meal/bolus interference).
    Flags if median hourly drift > ±10 mg/dL/hr sustained across nights.
    """
    # Group by date, get 2–4am readings per night
    # Fit linear slope per night
    # If median slope > +10: basal likely too low
    # If median slope < -10: basal likely too high
    # If within ±10: return info flag confirming well-calibrated
```

### Rule 6 — Postprandial timing pattern (data-driven)
```python
def check_bolus_timing(meals_df: pd.DataFrame, settings: PumpSettings | None = None) -> Flag | None:
    """
    Flags if median bolus delay > 0 minutes (bolusing after carb entry).
    Only meaningful when logs_carbs_at_meal_end=False, or when delay is
    clearly post-meal. Negative delays indicate pre-bolusing — do not flag.
    """
    median_delay = meals_df['bolus_delay_min'].median()
    if median_delay <= 0:
        return None  # pre-bolusing or bolus at meal start — good
```

---

## `cli.py` integration

Add `--settings` flag:
```
python cli.py export.zip --settings '{"basal_u_hr": 1.0, "isf": 40, "icr": 10, "tdd_u_day": 40, "dia_hours": 4.0, "target_bg": 100, "insulin_type": "humalog", "pump_model": "tslim_x2"}'
```

Output: list of flags sorted by severity (action → warning → info).

---

## Definition of done

- [ ] All 6 rules implemented and tested with known inputs
- [ ] `Flag.locked = True` correctly set for pump-locked settings
- [ ] Data-driven rules (basal drift, timing) gracefully handle insufficient data (< 14 days)
- [ ] `cli.py --settings` outputs formatted flag list
- [ ] No hardcoded user-specific values — all thresholds are configurable constants at module top
