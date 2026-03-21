# Known data quirks and analysis decisions

This document records findings from real xDrip exports that informed the analysis logic. Fill in your own values here to use as regression anchors when testing against a known export.

## Reference values (your export, last 90 days)

| Metric                  | Value |
|-------------------------|-------|
| Mean BG                 |       |
| GMI                     |       |
| Std Dev                 |       |
| TIR (70–180)            |       |
| TBR <70                 |       |
| TBR <54                 |       |
| TAR >180                |       |
| TAR >250                |       |
| Total readings          |       |
| Days with <200 readings |       |

## TDD discrepancy — critical

- Pump-reported TDD will always exceed xDrip's Treatments table total
- xDrip only logs manually-entered boluses; pump auto-corrections (Control-IQ, AAPS, etc.) are not recorded
- Basal contribution = `basal_u_hr × 24`
- **Never use xDrip treatment data alone to estimate TDD. Always use pump-reported value.**

## Bolus timing — logging convention

`bolus_delay_min` in the analysis is `bolus.timestamp − carb_entry.timestamp`.

- If carbs are logged at **meal start**: positive delay = post-meal bolus, negative = pre-bolus
- If carbs are logged at **meal end**: negative delay indicates bolusing at or before meal start (good timing); positive means bolusing after finishing

The `logs_carbs_at_meal_end` toggle in the settings form controls how the advisor interprets and labels this value.

## Settings checker — expected flag behaviour

| Rule             | Fires when                               | Severity     |
|------------------|------------------------------------------|--------------|
| ISF vs 1700 rule | Configured ISF > 1700/TDD × 1.15         | action       |
| ICR vs 500 rule  | Configured ICR < 500/TDD × 0.85          | info         |
| DIA mismatch     | Configured DIA > insulin's known max DIA | info/warning |
| Target BG lock   | Pump model is tslim_x2 or mobi           | info         |
| Basal drift      | Median 2–4am slope > ±10 mg/dL/hr        | warning      |
| Bolus timing     | Median bolus_delay_min > 0               | warning      |
