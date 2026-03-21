import type { MealAnalysis } from '../types/api'
import { ExcursionHistogram } from './charts/ExcursionHistogram'
import { InfoTooltip } from './InfoTooltip'

interface Props {
  meals: MealAnalysis
  logsCarbsAtMealEnd?: boolean
}

function MetricCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div style={{ background: '#111', borderRadius: 10, padding: '14px 18px', flex: '1 1 140px' }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: '#fff' }}>
        {value}<span style={{ fontSize: 13, color: '#aaa', marginLeft: 4 }}>{unit}</span>
      </div>
    </div>
  )
}

export function MealDeepDive({ meals, logsCarbsAtMealEnd = true }: Props) {
  const delay = meals.mean_bolus_delay_min
  const onset = 20  // conservative estimate without knowing insulin type here
  const headStart = Math.round(delay + onset)

  const delayLabel = logsCarbsAtMealEnd ? 'after finishing meal' : 'after logging carbs'
  const absorptionNote = logsCarbsAtMealEnd
    ? 'Since carbs are logged at the end of the meal, food absorption begins immediately — before insulin starts acting.'
    : 'Food absorption may have already started before insulin begins acting.'

  return (
    <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 20 }}>
      <h4 style={{ margin: '0 0 16px', color: '#ccc', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>
        Meal Analysis ({meals.meal_count} meals)
      </h4>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <MetricCard label="Pre-meal BG" value={meals.mean_pre_meal_bg.toFixed(0)} unit="mg/dL" />
        <MetricCard label="Peak BG" value={meals.mean_peak_bg.toFixed(0)} unit="mg/dL" />
        <MetricCard label="Mean excursion" value={`+${meals.mean_excursion.toFixed(0)}`} unit="mg/dL" />
        <MetricCard label={`Bolus delay (${delayLabel})`} value={`+${delay.toFixed(0)}`} unit="min" />
      </div>

      <div style={{ marginBottom: 20 }}>
        <h5 style={{ margin: '0 0 8px', color: '#aaa', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1, display: 'flex', alignItems: 'center' }}>
          Excursion distribution
          <InfoTooltip content="How much your blood glucose rose above your pre-meal level (peak BG − pre-meal BG) across all matched meals. Smaller excursions mean better meal coverage. Each bar is a count of meals in that range." />
        </h5>
        <ExcursionHistogram data={meals.excursion_histogram} />
      </div>

      {delay > 0 && (
        <div style={{
          background: '#222',
          borderRadius: 8,
          padding: '14px 16px',
          borderLeft: '3px solid #BA7517',
          fontSize: 14,
          color: '#ccc',
          lineHeight: 1.6,
        }}>
          Bolus logged on average <strong style={{ color: '#fff' }}>+{delay.toFixed(0)} min</strong> {delayLabel}.
          With typical insulin onset ~{onset} min, action starts ~<strong style={{ color: '#fff' }}>{headStart} min</strong> after your carb entry.
          {' '}{absorptionNote}
        </div>
      )}
    </div>
  )
}
