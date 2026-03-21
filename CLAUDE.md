# Glychart — project context for Claude Code

## What this project is
A local web app for analyzing xDrip+ CGM data exports and checking insulin pump settings against clinical rules.

## Critical domain context
- xDrip exports a ZIP file containing a SQLite database (`export.db`) with tables documented in `docs/xdrip-schema.md`
- The Treatments table only captures manually-entered boluses — pump auto-corrections (Control-IQ, etc.) are NOT logged there. TDD from the pump will always exceed what xDrip records
- DIA is locked at 5h on the t:slim X2 and Mobi even for fast insulins (Lyumjev/Fiasp actual DIA ~3–4h) — this creates phantom IOB that underdoses subsequent meals. Surface this as a warning, do not try to correct for it algorithmically
- Target BG is locked at 110 mg/dL on the X2/Mobi — flag alternatives (e.g. twiist: 87 mg/dL) in the settings advisor
- If carbs are logged at meal **end** and bolus is at meal **start**, `bolus_delay_min` will be negative — this is correct pre-bolusing behaviour and the advisor should NOT flag it
- Lyumjev onset: ~15 min, peak: ~30–45 min, DIA: ~3–4h (vs Humalog/Novolog: onset ~30 min, peak ~60–90 min)

## What the settings checker flags
1. ISF too conservative vs the 1700 rule → suggest tightening
2. DIA locked for fast insulin → phantom IOB warning (informational, not actionable on locked pumps)
3. Target BG locked → note alternatives available on other pumps
4. Overnight basal drift → if 2–4am slope > ±10 mg/dL/hr flag basal review
5. Postprandial excursion pattern → flag post-meal bolusing with quantified delay

## Architecture
See `docs/architecture.md`. Backend is Python/FastAPI, frontend is React/Vite/Recharts. Everything runs locally — no cloud, no auth, no persistence beyond localStorage for settings.

## Running the project
See `README.md`. Backend: `cd backend && uv sync && uv run uvicorn main:app --reload --port 8000`. Frontend: `cd frontend && npm install && npm run dev`.

## Bolus timing edge cases
These scenarios are surfaced as static guidance cards in the SettingsAdvisor (not derived from data):

1. **Unknown meal size** — split bolus: partial upfront, remainder mid-meal or after
2. **BG 70–80 or trending down pre-meal** — eat fast carbs first, stabilize, then bolus at start of meal; exercise mode useful as a temporary target override
3. **Exercise planned** — activate exercise mode (target 180) 60–90 min before activity; consider reduced bolus for any meal within the preceding insulin DIA window; deactivate within 1–2h of finishing to allow post-exercise correction

## Exercise mode (t:slim X2 specific)
The X2 has a built-in exercise mode that sets the target BG to 180 mg/dL. Useful beyond literal exercise — any scenario where the algorithm should tolerate higher BG without correcting (pre-meal lows, uncertain absorption, etc.). Timing of activation and deactivation matters as much as using it at all.
