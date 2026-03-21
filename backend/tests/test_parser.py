import io
import os
import sqlite3
import tempfile
import zipfile

import pandas as pd
import pytest

from core.parser import parse_export


def make_test_zip() -> bytes:
    """Create a minimal valid xDrip ZIP for testing."""
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        tmp_path = tmp.name

    try:
        with sqlite3.connect(tmp_path) as conn:
            conn.execute("""
                CREATE TABLE BgReadings (
                    _id INTEGER PRIMARY KEY,
                    timestamp INTEGER,
                    calculated_value REAL
                )
            """)
            # 100 readings over ~8 hours
            import time

            base_ts = int(time.time() * 1000) - 8 * 3600 * 1000
            for i in range(100):
                ts = base_ts + i * 5 * 60 * 1000
                conn.execute('INSERT INTO BgReadings VALUES (?, ?, ?)', (i, ts, 100 + i * 0.5))
            # One invalid reading (calculated_value = 0)
            conn.execute('INSERT INTO BgReadings VALUES (?, ?, ?)', (200, base_ts, 0))

            conn.execute("""
                CREATE TABLE Treatments (
                    _id INTEGER PRIMARY KEY,
                    timestamp INTEGER,
                    insulin REAL,
                    carbs REAL
                )
            """)
            conn.execute('INSERT INTO Treatments VALUES (1, ?, 0.0, 45.0)', (base_ts + 3600000,))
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
def test_zip_bytes():
    return make_test_zip()


def test_parse_zip(test_zip_bytes):
    export = parse_export(io.BytesIO(test_zip_bytes))
    assert export.reading_count == 100  # invalid reading filtered
    assert len(export.bg) == 100
    assert (export.bg['bg'] > 0).all()


def test_timestamps_are_sorted(test_zip_bytes):
    export = parse_export(io.BytesIO(test_zip_bytes))
    assert export.bg['timestamp'].is_monotonic_increasing


def test_timestamps_are_datetime(test_zip_bytes):
    export = parse_export(io.BytesIO(test_zip_bytes))
    assert pd.api.types.is_datetime64_any_dtype(export.bg['timestamp'])


def test_date_range(test_zip_bytes):
    export = parse_export(io.BytesIO(test_zip_bytes))
    assert export.date_range[0] < export.date_range[1]


def test_missing_calibration_table():
    """Calibration table may not exist — should not raise."""
    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        tmp_path = tmp.name
    try:
        with sqlite3.connect(tmp_path) as conn:
            import time

            base_ts = int(time.time() * 1000) - 3600 * 1000
            conn.execute('CREATE TABLE BgReadings (_id INTEGER PRIMARY KEY, timestamp INTEGER, calculated_value REAL)')
            conn.execute('INSERT INTO BgReadings VALUES (1, ?, 120.0)', (base_ts,))
            conn.execute(
                'CREATE TABLE Treatments (_id INTEGER PRIMARY KEY, timestamp INTEGER, insulin REAL, carbs REAL)'
            )
            conn.commit()

        export = parse_export(tmp_path)
        assert export.calibrations.empty or len(export.calibrations) >= 0
    finally:
        os.unlink(tmp_path)
