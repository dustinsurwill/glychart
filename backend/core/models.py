from typing import Literal

from pydantic import BaseModel


class PumpSettings(BaseModel):
    basal_u_hr: float
    isf: float  # 1:X — store X
    icr: float  # 1:X — store X
    tdd_u_day: float
    dia_hours: float
    target_bg: float
    insulin_type: Literal['lyumjev', 'humalog', 'novolog', 'fiasp']
    pump_model: Literal['tslim_x2', 'mobi', 'twiist', 'ilet', '780g'] = 'tslim_x2'
    uses_aps: bool = False  # automated pump system (Control-IQ, AAPS, Loop, etc.)
    logs_carbs_at_meal_end: bool = True  # carbs logged when done eating vs when starting


class Flag(BaseModel):
    severity: Literal['info', 'warning', 'action']
    field: str
    title: str
    detail: str
    formula: str | None = None
    suggestion: str | None = None
    locked: bool = False


class WeeklyPoint(BaseModel):
    week_start: str
    mean_bg: float
    gmi: float
    tir: float
    tar: float
    tbr: float


class QuarterlyPoint(BaseModel):
    quarter: str
    mean_bg: float
    gmi: float
    tir: float
    tar: float
    tbr: float


class DailyPoint(BaseModel):
    date: str
    mean_bg: float
    tir: float
    tar: float
    tbr: float
    reading_count: int


class GlucoseMetrics(BaseModel):
    days: int
    mean_bg: float
    gmi: float
    std_dev: float
    tir_pct: float  # 70–180
    tbr_lt70_pct: float
    tbr_lt54_pct: float
    tar_gt180_pct: float
    tar_gt250_pct: float
    reading_count: int
    hourly_means: list[float | None]
    hourly_medians: list[float | None]
    hourly_p25: list[float | None]
    hourly_p75: list[float | None]
    daily_trend: list[DailyPoint]
    weekly_trend: list[WeeklyPoint]
    quarterly_trend: list[QuarterlyPoint]


class HistogramBucket(BaseModel):
    label: str
    count: int
    pct: float


class MealAnalysis(BaseModel):
    meal_count: int
    mean_pre_meal_bg: float
    mean_peak_bg: float
    mean_excursion: float
    median_excursion: float
    mean_time_to_peak_min: float
    mean_bolus_delay_min: float
    pct_excursion_gt50: float
    pct_excursion_gt100: float
    excursion_histogram: list[HistogramBucket]


class SettingsCheckRequest(BaseModel):
    settings: PumpSettings
    session_id: str | None = None
    days: int = 90


class SettingsReport(BaseModel):
    flags: list[Flag]
    settings_received: PumpSettings
