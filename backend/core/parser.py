import io
import sqlite3
import tempfile
import zipfile
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import pandas as pd


@dataclass
class ParsedExport:
    bg: pd.DataFrame  # columns: timestamp, bg
    treatments: pd.DataFrame  # columns: timestamp, insulin, carbs
    calibrations: pd.DataFrame
    date_range: tuple[datetime, datetime]
    reading_count: int


def parse_export(source: str | Path | io.BytesIO) -> ParsedExport:
    """Accept a file path (ZIP or raw SQLite) or a BytesIO object."""
    if isinstance(source, (str, Path)):
        path = Path(source)
        if path.suffix == '.zip':
            data = path.read_bytes()
            source = io.BytesIO(data)
        else:
            # Raw SQLite file
            return _parse_sqlite(str(path))

    # BytesIO — try as ZIP first
    try:
        return _parse_zip(source)
    except zipfile.BadZipFile:
        source.seek(0)
        # Write to temp file and parse as SQLite
        with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
            tmp.write(source.read())
            tmp_path = tmp.name
        try:
            return _parse_sqlite(tmp_path)
        finally:
            Path(tmp_path).unlink(missing_ok=True)


def _parse_zip(source: io.BytesIO) -> ParsedExport:
    with zipfile.ZipFile(source) as zf:
        # Find the SQLite file by extension (.db or .sqlite)
        db_names = [n for n in zf.namelist() if n.endswith('.db') or n.endswith('.sqlite')]
        if not db_names:
            raise ValueError('No .db or .sqlite file found in ZIP')
        db_name = db_names[0]
        db_bytes = zf.read(db_name)

    with tempfile.NamedTemporaryFile(suffix='.db', delete=False) as tmp:
        tmp.write(db_bytes)
        tmp_path = tmp.name

    try:
        return _parse_sqlite(tmp_path)
    finally:
        Path(tmp_path).unlink(missing_ok=True)


def _parse_sqlite(db_path: str) -> ParsedExport:
    with sqlite3.connect(db_path) as conn:
        bg_df = pd.read_sql('SELECT timestamp, calculated_value FROM BgReadings WHERE calculated_value > 0', conn)
        bg_df['timestamp'] = pd.to_datetime(bg_df['timestamp'], unit='ms', utc=True).dt.tz_localize(None)
        bg_df = bg_df.rename(columns={'calculated_value': 'bg'}).sort_values('timestamp').reset_index(drop=True)

        treatments_df = pd.read_sql('SELECT timestamp, insulin, carbs FROM Treatments', conn)
        treatments_df['timestamp'] = pd.to_datetime(treatments_df['timestamp'], unit='ms', utc=True).dt.tz_localize(
            None
        )
        treatments_df = treatments_df.sort_values('timestamp').reset_index(drop=True)

        # Calibrations may be missing
        try:
            cal_df = pd.read_sql('SELECT timestamp, bg, estimate_bg_at_time_of_calibration FROM Calibration', conn)
            cal_df['timestamp'] = pd.to_datetime(cal_df['timestamp'], unit='ms', utc=True).dt.tz_localize(None)
            cal_df = cal_df.sort_values('timestamp').reset_index(drop=True)
        except Exception:
            cal_df = pd.DataFrame(columns=['timestamp', 'bg', 'estimate_bg_at_time_of_calibration'])

    if bg_df.empty:
        raise ValueError('No valid BG readings found')

    date_range = (bg_df['timestamp'].min().to_pydatetime(), bg_df['timestamp'].max().to_pydatetime())

    return ParsedExport(
        bg=bg_df,
        treatments=treatments_df,
        calibrations=cal_df,
        date_range=date_range,
        reading_count=len(bg_df),
    )
