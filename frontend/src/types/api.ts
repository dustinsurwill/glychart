export interface PumpSettings {
  basal_u_hr: number
  isf: number
  icr: number
  tdd_u_day: number
  dia_hours: number
  target_bg: number
  insulin_type: 'lyumjev' | 'humalog' | 'novolog' | 'fiasp'
  pump_model: 'tslim_x2' | 'mobi' | 'twiist' | 'ilet' | '780g'
  uses_aps: boolean           // using automated pump system (Control-IQ, AAPS, etc.)
  logs_carbs_at_meal_end: boolean  // true = carbs logged when done eating (vs when starting)
}

export interface Flag {
  severity: 'info' | 'warning' | 'action'
  field: string
  title: string
  detail: string
  formula: string | null
  suggestion: string | null
  locked: boolean
}

export interface WeeklyPoint {
  week_start: string
  mean_bg: number
  gmi: number
  tir: number
  tar: number
  tbr: number
}

export interface QuarterlyPoint {
  quarter: string
  mean_bg: number
  gmi: number
  tir: number
  tar: number
  tbr: number
}

export interface DailyPoint {
  date: string
  mean_bg: number
  tir: number
  tar: number
  tbr: number
  reading_count: number
}

export interface GlucoseMetrics {
  days: number
  mean_bg: number
  gmi: number
  std_dev: number
  tir_pct: number
  tbr_lt70_pct: number
  tbr_lt54_pct: number
  tar_gt180_pct: number
  tar_gt250_pct: number
  reading_count: number
  hourly_means: (number | null)[]
  hourly_medians: (number | null)[]
  hourly_p25: (number | null)[]
  hourly_p75: (number | null)[]
  daily_trend: DailyPoint[]
  weekly_trend: WeeklyPoint[]
  quarterly_trend: QuarterlyPoint[]
}

export interface HistogramBucket {
  label: string
  count: number
  pct: number
}

export interface MealAnalysis {
  meal_count: number
  mean_pre_meal_bg: number
  mean_peak_bg: number
  mean_excursion: number
  median_excursion: number
  mean_time_to_peak_min: number
  mean_bolus_delay_min: number
  pct_excursion_gt50: number
  pct_excursion_gt100: number
  excursion_histogram: HistogramBucket[]
}

export interface SettingsReport {
  flags: Flag[]
  settings_received: PumpSettings
}

export interface UploadResponse {
  session_id: string
  date_range: [string, string]
  reading_count: number
}
