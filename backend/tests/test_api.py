import io
import os
import sqlite3
import tempfile
import time
import zipfile

import pytest


def make_test_zip() -> bytes:
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        tmp_path = tmp.name
    try:
        with sqlite3.connect(tmp_path) as conn:
            conn.execute('CREATE TABLE BgReadings (_id INTEGER PRIMARY KEY, timestamp INTEGER, calculated_value REAL)')
            base_ts = int(time.time() * 1000) - 90 * 24 * 3600 * 1000
            for i in range(500):
                ts = base_ts + i * 5 * 60 * 1000
                conn.execute('INSERT INTO BgReadings VALUES (?, ?, ?)', (i, ts, 100 + (i % 80)))
            conn.execute(
                'CREATE TABLE Treatments (_id INTEGER PRIMARY KEY, timestamp INTEGER, insulin REAL, carbs REAL)'
            )
            conn.commit()
        with open(tmp_path, 'rb') as f:
            db_bytes = f.read()
    finally:
        os.unlink(tmp_path)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as zf:
        zf.writestr('export.db', db_bytes)
    return buf.getvalue()


@pytest.fixture
def sample_zip():
    return make_test_zip()


@pytest.fixture
async def client():
    from httpx import ASGITransport, AsyncClient

    from main import app

    async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
        yield c


@pytest.mark.anyio
async def test_upload_and_metrics(client, sample_zip):
    r = await client.post('/api/upload', files={'file': ('export.zip', sample_zip, 'application/zip')})
    assert r.status_code == 200
    data = r.json()
    assert 'session_id' in data
    sid = data['session_id']

    r2 = await client.get(f'/api/metrics?session_id={sid}&days=90')
    assert r2.status_code == 200
    metrics = r2.json()
    assert 0 < metrics['tir_pct'] <= 100
    assert 5 <= metrics['gmi'] <= 15


@pytest.mark.anyio
async def test_upload_non_zip_rejected(client):
    r = await client.post('/api/upload', files={'file': ('export.txt', b'not a zip', 'text/plain')})
    assert r.status_code == 400


@pytest.mark.anyio
async def test_missing_session_returns_404(client):
    r = await client.get('/api/metrics?session_id=nonexistent-id&days=90')
    assert r.status_code == 404


@pytest.mark.anyio
async def test_settings_check_no_session(client):
    payload = {
        'settings': {
            'basal_u_hr': 1.6,
            'isf': 30,
            'icr': 5.5,
            'tdd_u_day': 73,
            'dia_hours': 5.0,
            'target_bg': 110,
            'insulin_type': 'lyumjev',
            'pump_model': 'tslim_x2',
        }
    }
    r = await client.post('/api/settings/check', json=payload)
    assert r.status_code == 200
    data = r.json()
    assert 'flags' in data
    assert len(data['flags']) > 0


@pytest.mark.anyio
async def test_meals_endpoint(client, sample_zip):
    r = await client.post('/api/upload', files={'file': ('export.zip', sample_zip, 'application/zip')})
    sid = r.json()['session_id']
    r2 = await client.get(f'/api/meals?session_id={sid}&days=90')
    assert r2.status_code == 200
    data = r2.json()
    assert 'meal_count' in data
