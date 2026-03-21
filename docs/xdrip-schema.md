# xDrip SQLite schema reference

The xDrip export ZIP contains a SQLite file. The tables below are the ones used by Glychart. Column names are verbatim from the schema.

## BgReadings (325,806 rows in reference export)

Primary glucose data. One row per CGM reading, every ~5 minutes.

| Column                   | Type    | Notes                                                                   |
|--------------------------|---------|-------------------------------------------------------------------------|
| `_id`                    | INTEGER | Primary key                                                             |
| `timestamp`              | INTEGER | Unix ms — convert with `pd.to_datetime(col, unit='ms')`                 |
| `calculated_value`       | REAL    | BG in mg/dL — the value to use. Filter `> 0` to remove invalid readings |
| `calculated_value_slope` | REAL    | Rate of change (mg/dL per ms)                                           |
| `source_info`            | TEXT    | e.g. `'G6 Native'`, `'G6 Native::Backfill'`                             |
| `sensor_uuid`            | TEXT    | Groups readings by sensor session                                       |
| `noise`                  | TEXT    | Noise classification — filter or flag if non-null                       |

**Query pattern:**
```python
df = pd.read_sql("SELECT timestamp, calculated_value FROM BgReadings WHERE calculated_value > 0", conn)
df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
df = df.rename(columns={'calculated_value': 'bg'}).sort_values('timestamp')
```

## Treatments (4,376 rows in reference export)

Manual bolus and carb entries. Does NOT include Control-IQ auto-corrections — those are delivered silently by the pump and never appear here.

| Column       | Type    | Notes                                                 |
|--------------|---------|-------------------------------------------------------|
| `_id`        | INTEGER | Primary key                                           |
| `timestamp`  | INTEGER | Unix ms                                               |
| `insulin`    | REAL    | Units delivered. 0 if carb-only entry                 |
| `carbs`      | REAL    | Grams. 0 if bolus-only entry                          |
| `eventType`  | TEXT    | e.g. `'<none>'`, `'Meal Bolus'`, `'Correction Bolus'` |
| `enteredBy`  | TEXT    | Source — `'xdrip'` for manual entries                 |
| `notes`      | TEXT    | Free text, often null                                 |
| `created_at` | TEXT    | ISO string, redundant with timestamp                  |

**Important:** The user logs carbs when they finish eating, then boluses ~11 min later. Bolus timing analysis must use `timestamp` (not `created_at`) and must treat the carb entry timestamp as the end-of-meal time, not start-of-meal.

**Query pattern:**
```python
df = pd.read_sql("SELECT timestamp, insulin, carbs FROM Treatments", conn)
df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
meals = df[df['carbs'] > 0].copy()
boluses = df[df['insulin'] > 0].copy()
```

## Calibration

Finger-stick calibration events. Used to assess CGM accuracy over time — not required for core dashboard.

| Column                               | Type    | Notes                              |
|--------------------------------------|---------|------------------------------------|
| `timestamp`                          | INTEGER | Unix ms                            |
| `bg`                                 | REAL    | Finger-stick BG in mg/dL           |
| `estimate_bg_at_time_of_calibration` | REAL    | CGM reading at time of calibration |

## Sensors

Tracks individual sensor sessions.

| Column       | Type    | Notes                               |
|--------------|---------|-------------------------------------|
| `uuid`       | TEXT    | Matches `sensor_uuid` in BgReadings |
| `started_at` | INTEGER | Unix ms — sensor start time         |
| `stopped_at` | INTEGER | Unix ms — 0 if still active         |

## Tables not used by Glychart

`UserErrors`, `UploaderQueue`, `TransmitterData`, `SensorSendQueue`, `PebbleMovement`, `HeartRate`, `LibreData`, `LibreBlock`, `Libre2Sensors`, `Libre2RawValue2`, `DesertSync`, `CalibrationSendQueue`, `CalibrationRequest`, `BgSendQueue`, `APStatus`, `Prediction`, `PenData`, `Notifications`, `Reminder`, `ActiveBluetoothDevice`, `AcceleratorData`, `Accuracy`

## ZIP structure

```
export.zip
└── export.db    ← SQLite file, open directly with sqlite3
```

Some exports may also include CSV files alongside the SQLite — ignore them. Always use the SQLite file for accuracy.
