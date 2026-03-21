import { useState } from 'react'
import type { PumpSettings } from '../types/api'

const STORAGE_KEY = 'glychart_settings'

const DEFAULT_SETTINGS: PumpSettings = {
  // Population-average T1D starting values
  // TDD ~40 U/day → ISF = 1700/40 = 42 → rounded to 45, ICR = 500/40 = 12.5
  // Basal ≈ 45% of TDD = ~18U/day = 0.75 U/hr
  basal_u_hr: 0.75,
  isf: 45,
  icr: 12,
  tdd_u_day: 40,
  dia_hours: 4.0,
  target_bg: 100,
  insulin_type: 'humalog',
  pump_model: 'tslim_x2',
  uses_aps: false,
  logs_carbs_at_meal_end: false,
}

export function useSettings() {
  const [settings, setSettings] = useState<PumpSettings>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      return stored ? { ...DEFAULT_SETTINGS, ...JSON.parse(stored) } : DEFAULT_SETTINGS
    } catch {
      return DEFAULT_SETTINGS
    }
  })

  const updateSettings = (patch: Partial<PumpSettings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  return { settings, updateSettings }
}
