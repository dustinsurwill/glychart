# Architecture

## Overview

```
xDrip ZIP upload
      │
      ▼
┌─────────────────────────────────────┐
│  Python backend (FastAPI)           │
│  ┌──────────┐  ┌──────────────────┐ │
│  │  Parser  │  │ Settings checker │ │
│  └────┬─────┘  └────────┬─────────┘ │
│       │                 │           │
│  ┌────▼─────────────────▼─────────┐ │
│  │     Analysis engine            │ │
│  │  glucose_metrics · meal_analysis│ │
│  └────────────────────────────────┘ │
└──────────────┬──────────────────────┘
               │ JSON (REST)
               ▼
┌─────────────────────────────────────┐
│  React frontend (Vite)              │
│  Dashboard · Meal view · Advisor    │
└─────────────────────────────────────┘
```

## Backend structure

```
backend/
├── main.py                  # FastAPI app, route registration
├── routers/
│   ├── upload.py            # POST /api/upload  — accepts ZIP, returns session_id
│   ├── metrics.py           # GET  /api/metrics — TIR, GMI, hourly, weekly
│   ├── meals.py             # GET  /api/meals   — postprandial analysis
│   └── settings.py          # POST /api/settings/check — rules engine
├── core/
│   ├── parser.py            # ZIP → sqlite3 → DataFrames
│   ├── glucose_metrics.py   # TIR, GMI, std dev, hourly curve, weekly trend
│   ├── meal_analysis.py     # Postprandial excursions, bolus timing delta
│   ├── settings_checker.py  # Rules engine — ISF/ICR/basal/DIA/timing flags
│   └── models.py            # Pydantic models for all API responses
├── tests/
│   ├── test_parser.py
│   ├── test_glucose_metrics.py
│   ├── test_meal_analysis.py
│   └── test_settings_checker.py
└── pyproject.toml
```

## Frontend structure

```
frontend/
├── src/
│   ├── App.tsx
│   ├── components/
│   │   ├── FileUpload.tsx        # ZIP drag-and-drop, sends to /api/upload
│   │   ├── SettingsForm.tsx      # Pump settings entry (basal, ISF, ICR, TDD, DIA)
│   │   ├── Dashboard.tsx         # TIR strip, GMI card, hourly BG curve
│   │   ├── MealDeepDive.tsx      # Excursion histogram, timing breakdown
│   │   ├── SettingsAdvisor.tsx   # Flagged issues, formula explanations
│   │   └── charts/
│   │       ├── TIRBar.tsx        # Horizontal stacked bar (5 zones)
│   │       ├── HourlyCurve.tsx   # AreaChart, 24h mean BG
│   │       ├── WeeklyTrend.tsx   # Bar chart, GMI by week/quarter
│   │       └── ExcursionHistogram.tsx
│   ├── hooks/
│   │   ├── useMetrics.ts         # SWR fetch from /api/metrics
│   │   ├── useMeals.ts
│   │   └── useSettings.ts        # localStorage persistence
│   └── types/
│       └── api.ts                # TypeScript types matching Pydantic models
├── index.html
├── vite.config.ts
└── package.json
```

## API contract (key endpoints)

### POST /api/upload
- Body: `multipart/form-data`, field `file` = ZIP
- Response: `{ session_id: str, date_range: [str, str], reading_count: int }`
- Stores parsed DataFrames in a server-side session dict (in-memory, single user)

### GET /api/metrics?session_id=&days=90
- Response: `GlucoseMetrics` — see `models.py`
- Includes: mean_bg, gmi, std_dev, tir_pct, tbr_pct, tar_pct, hourly_means[24], weekly_trend[]

### GET /api/meals?session_id=&days=90
- Response: `MealAnalysis`
- Includes: meal_count, mean_excursion, median_excursion, mean_peak_bg, mean_time_to_peak_min, mean_bolus_delay_min, excursion_histogram[], meals[]

### POST /api/settings/check
- Body: `PumpSettings` — basal, isf, icr, tdd, dia, insulin_type, target_bg
- Response: `SettingsReport` — list of `Flag` objects with severity, field, message, suggestion

## Data flow notes

1. The upload endpoint extracts the ZIP in memory, opens the SQLite with `sqlite3`, reads the three key tables into DataFrames, and caches them by session_id. No files are written to disk beyond a temp file for sqlite3 to open (sqlite3 requires a file path).
2. All analysis runs on the cached DataFrames — subsequent API calls are fast.
3. The frontend stores `PumpSettings` in localStorage and sends them with every settings check call. Settings do not go to the backend on upload — they are always user-controlled.
4. Session data is lost on backend restart. This is intentional — local tool, single user, privacy-first.

## Local development

```bash
# Backend
cd backend && uv sync
uv run uvicorn main:app --reload --port 8000

# Frontend
cd frontend && npm install
npm run dev   # runs on :5173, proxies /api to :8000
```
