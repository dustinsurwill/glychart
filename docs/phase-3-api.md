# Phase 3 — FastAPI backend

**Goal:** Wrap the Phase 1 + 2 modules in a REST API. Single-user, local-only, no auth, in-memory session state.

**Estimated time:** ~3 days  
**Deliverable:** `uvicorn main:app` serving all endpoints, tested with pytest + httpx

---

## `main.py`

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import upload, metrics, meals, settings

app = FastAPI(title='Glychart API', version='0.1.0')

app.add_middleware(
    CORSMiddleware,
    allow_origins=['http://localhost:5173'],  # Vite dev server
    allow_methods=['*'],
    allow_headers=['*'],
)

app.include_router(upload.router, prefix='/api')
app.include_router(metrics.router, prefix='/api')
app.include_router(meals.router, prefix='/api')
app.include_router(settings.router, prefix='/api')

# In-memory session store — module-level dict, cleared on restart
# Key: session_id (UUID str), Value: ParsedExport
SESSION_STORE: dict[str, 'ParsedExport'] = {}
```

---

## `routers/upload.py`

```python
from fastapi import APIRouter, UploadFile, HTTPException
from core.parser import parse_export
import uuid, io

router = APIRouter()

@router.post('/upload')
async def upload_export(file: UploadFile):
    if not file.filename.endswith('.zip'):
        raise HTTPException(400, 'File must be a .zip export from xDrip+')

    contents = await file.read()
    try:
        export = parse_export(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(422, f'Failed to parse export: {e}')

    session_id = str(uuid.uuid4())
    SESSION_STORE[session_id] = export  # import from main

    return {
        'session_id': session_id,
        'date_range': [export.date_range[0].isoformat(), export.date_range[1].isoformat()],
        'reading_count': export.reading_count,
    }
```

**Note:** Import `SESSION_STORE` from `main` to share state. Alternatively use FastAPI `app.state` — either is fine for a local single-user tool.

---

## `routers/metrics.py`

```python
@router.get('/metrics')
async def get_metrics(session_id: str, days: int = 90):
    export = get_session(session_id)  # raises 404 if missing
    return compute_full_metrics(export.bg, days=days)
```

Response shape — define as Pydantic model in `core/models.py`:
```python
class GlucoseMetrics(BaseModel):
    days: int
    mean_bg: float
    gmi: float
    std_dev: float
    tir_pct: float        # 70–180
    tbr_lt70_pct: float
    tbr_lt54_pct: float
    tar_gt180_pct: float
    tar_gt250_pct: float
    reading_count: int
    hourly_means: list[float | None]     # 24 values
    weekly_trend: list[WeeklyPoint]
    quarterly_trend: list[QuarterlyPoint]
```

---

## `routers/meals.py`

```python
@router.get('/meals')
async def get_meals(session_id: str, days: int = 90):
    export = get_session(session_id)
    meals_df = match_meals(export.bg, export.treatments, days=days)
    return compute_meal_summary(meals_df)
```

Response shape:
```python
class MealAnalysis(BaseModel):
    meal_count: int
    mean_pre_meal_bg: float
    mean_peak_bg: float
    mean_excursion: float
    median_excursion: float
    mean_time_to_peak_min: float
    mean_bolus_delay_min: float    # time after finishing meal
    pct_excursion_gt50: float
    pct_excursion_gt100: float
    excursion_histogram: list[HistogramBucket]
```

---

## `routers/settings.py`

```python
@router.post('/settings/check')
async def check_settings(body: SettingsCheckRequest):
    """
    Body includes PumpSettings + optional session_id for data-driven rules.
    If session_id provided, runs basal drift and timing checks against real data.
    If not, runs formula-only rules (ISF, ICR, DIA, target).
    """
```

Request:
```python
class SettingsCheckRequest(BaseModel):
    settings: PumpSettings
    session_id: str | None = None
    days: int = 90
```

Response:
```python
class SettingsReport(BaseModel):
    flags: list[Flag]          # sorted: action → warning → info
    settings_received: PumpSettings
```

---

## Error handling

```python
# shared utility in routers/__init__.py
from fastapi import HTTPException
from main import SESSION_STORE

def get_session(session_id: str):
    export = SESSION_STORE.get(session_id)
    if export is None:
        raise HTTPException(404, 'Session not found — please re-upload your export file')
    return export
```

---

## Tests (`tests/test_api.py`)

Use `httpx.AsyncClient` with FastAPI's `ASGITransport`:
```python
import pytest
from httpx import AsyncClient, ASGITransport
from main import app

@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
        yield c

async def test_upload_and_metrics(client, sample_zip_path):
    with open(sample_zip_path, 'rb') as f:
        r = await client.post('/api/upload', files={'file': ('export.zip', f, 'application/zip')})
    assert r.status_code == 200
    sid = r.json()['session_id']

    r2 = await client.get(f'/api/metrics?session_id={sid}&days=90')
    assert r2.status_code == 200
    data = r2.json()
    assert 50 < data['tir_pct'] < 100
    assert 6.0 < data['gmi'] < 10.0
```

---

## Definition of done

- [ ] All 4 routers implemented
- [ ] `pytest tests/test_api.py` passes
- [ ] CORS configured for Vite dev server origin
- [ ] Upload rejects non-ZIP files with 400
- [ ] Missing session_id returns 404 with clear message
- [ ] `uvicorn main:app --reload` starts without errors
