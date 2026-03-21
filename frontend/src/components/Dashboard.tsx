import { useState } from 'react'
import type { GlucoseMetrics, MealAnalysis } from '../types/api'
import { TIRBar } from './charts/TIRBar'
import { HourlyCurve } from './charts/HourlyCurve'
import { WeeklyTrend } from './charts/WeeklyTrend'
import { DailyTrend } from './charts/DailyTrend'
import { MealDeepDive } from './MealDeepDive'
import { InfoTooltip } from './InfoTooltip'

interface Props {
  metrics: GlucoseMetrics
  meals: MealAnalysis | null
  logsCarbsAtMealEnd?: boolean
  days: number
}

const GLOSSARY = [
  { term: 'TIR', full: 'Time in Range', def: 'The percentage of CGM readings within your target glucose range (typically 70–180 mg/dL). The international consensus target is >70% for most people with T1D.' },
  { term: 'TAR', full: 'Time Above Range', def: 'The percentage of readings above 180 mg/dL (high glucose zone). Target: <25%. Readings >250 mg/dL are "very high" — target <5%.' },
  { term: 'TBR', full: 'Time Below Range', def: 'The percentage of readings below 70 mg/dL (low glucose zone). Target: <4%. Readings <54 mg/dL are "very low" — target <1%.' },
  { term: 'GMI', full: 'Glucose Management Indicator', def: 'An estimate of what your HbA1c would be based on your CGM data, using the formula: 3.31 + 0.02392 × mean BG (mg/dL). Not identical to a lab A1c — treat as a directional estimate.' },
  { term: 'HbA1c / A1c', full: 'Glycated Hemoglobin', def: 'A lab test measuring average blood glucose over ~3 months. Expressed as a percentage. For T1D, most guidelines target <7–7.5%, though tighter goals may be appropriate with CGM.' },
  { term: 'Std Dev', full: 'Standard Deviation', def: 'A measure of glucose variability — how widely your readings are spread around your mean. Lower is generally better. For T1D, a std dev below ~36 mg/dL (or a CV below 36%) is considered well-controlled.' },
  { term: 'CV', full: 'Coefficient of Variation', def: 'Std Dev ÷ Mean BG, expressed as a percentage. Measures relative variability. Target: <36%. Not shown here but computable from Std Dev and Mean BG.' },
  { term: 'ISF', full: 'Insulin Sensitivity Factor', def: 'How many mg/dL one unit of insulin is expected to drop your blood glucose. Also called correction factor. Example: ISF 1:30 means 1U drops BG by 30 mg/dL.' },
  { term: 'ICR', full: 'Insulin-to-Carb Ratio', def: 'How many grams of carbohydrate are covered by one unit of insulin. Example: ICR 1:5 means 1U covers 5g of carbs.' },
  { term: 'TDD', full: 'Total Daily Dose', def: 'The total insulin delivered in a 24-hour period — basal plus all boluses. Used in the 1700/500 rules to estimate ISF and ICR.' },
  { term: 'DIA', full: 'Duration of Insulin Action', def: 'How long insulin remains active in the body. Configured in your pump to calculate IOB (insulin on board). If set too long, the pump overestimates remaining insulin and may under-dose subsequent corrections.' },
  { term: 'IOB', full: 'Insulin on Board', def: 'The estimated amount of active insulin still working in your body. Calculated by the pump using your DIA setting. Phantom IOB occurs when DIA is longer than actual insulin duration.' },
  { term: 'APS', full: 'Automated Pump System', def: 'A closed-loop insulin delivery system that automatically adjusts basal rates and corrections based on CGM data. Examples: Control-IQ (Tandem), AAPS, Loop, Omnipod 5.' },
  { term: 'CGM', full: 'Continuous Glucose Monitor', def: 'A wearable sensor that measures interstitial glucose every 5 minutes and sends readings to a receiver or phone. Examples: Dexcom G6/G7, Libre 3, Medtronic Guardian.' },
  { term: 'Postprandial', full: 'After a meal', def: 'Relating to the period following food intake. Postprandial excursion = the rise in blood glucose after eating. Typically measured as peak BG minus pre-meal BG.' },
  { term: 'Excursion', full: 'Glucose excursion', def: 'The rise in blood glucose above the pre-meal baseline after eating. Calculated as: peak BG − pre-meal BG. Smaller excursions indicate better meal coverage.' },
]

function MetricCard({ label, value, unit, sub, tooltip }: {
  label: string; value: string; unit?: string; sub?: string; tooltip?: string
}) {
  return (
    <div style={{
      background: '#1a1a1a',
      borderRadius: 10,
      padding: '16px 20px',
      flex: '1 1 140px',
    }}>
      <div style={{ fontSize: 11, color: '#888', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1, display: 'flex', alignItems: 'center' }}>
        {label}
        {tooltip && <InfoTooltip content={tooltip} below />}
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, color: '#fff' }}>
        {value}<span style={{ fontSize: 14, color: '#aaa', marginLeft: 4 }}>{unit}</span>
      </div>
      {sub && <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>{sub}</div>}
    </div>
  )
}

function GlossaryView() {
  return (
    <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 24 }}>
      <h3 style={{ margin: '0 0 20px', color: '#fff', fontSize: 16 }}>Glossary</h3>
      <div style={{ display: 'grid', gap: 12 }}>
        {GLOSSARY.map(({ term, full, def }) => (
          <div key={term} style={{ borderLeft: '3px solid #333', paddingLeft: 14 }}>
            <div style={{ marginBottom: 2 }}>
              <span style={{ fontWeight: 700, color: '#4a9eff', fontSize: 14 }}>{term}</span>
              <span style={{ color: '#888', fontSize: 13, marginLeft: 8 }}>{full}</span>
            </div>
            <div style={{ fontSize: 13, color: '#bbb', lineHeight: 1.6 }}>{def}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Dashboard({ metrics, meals, logsCarbsAtMealEnd = true, days }: Props) {
  const [tab, setTab] = useState<'glucose' | 'meals' | 'glossary'>('glucose')

  const tabs = [
    { id: 'glucose' as const, label: 'Glucose' },
    { id: 'meals' as const, label: 'Meals' },
    { id: 'glossary' as const, label: 'Glossary' },
  ]

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <MetricCard
          label="Mean BG" value={metrics.mean_bg.toFixed(0)} unit="mg/dL"
          tooltip="Average blood glucose across all readings in the chosen period (set with the 7d/14d/30d… buttons above)."
        />
        <MetricCard
          label="GMI" value={metrics.gmi.toFixed(1)} unit="%" sub="est. A1c"
          tooltip="Glucose Management Indicator — an estimate of HbA1c based on your CGM mean BG. Formula: 3.31 + 0.02392 × mean BG."
        />
        <MetricCard
          label="Std Dev" value={metrics.std_dev.toFixed(0)} unit="mg/dL"
          tooltip="Standard deviation — measures glucose variability. Target: below ~36 mg/dL (or CV <36%)."
        />
        <MetricCard
          label="TIR" value={metrics.tir_pct.toFixed(1)} unit="%" sub="70–180 mg/dL"
          tooltip="Time in Range — percentage of readings between 70–180 mg/dL. International target: >70%."
        />
        <MetricCard
          label="TAR" value={metrics.tar_gt180_pct.toFixed(1)} unit="%" sub=">180 mg/dL"
          tooltip="Time Above Range — percentage of readings above 180 mg/dL. Target: <25%. Readings >250 are 'very high' (target <5%)."
        />
        <MetricCard
          label="TBR" value={metrics.tbr_lt70_pct.toFixed(1)} unit="%" sub="<70 mg/dL"
          tooltip="Time Below Range — percentage of readings below 70 mg/dL. Target: <4%. Readings <54 are 'very low' (target <1%)."
        />
      </div>

      <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <h4 style={{ margin: '0 0 12px', color: '#ccc', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>
          Time in Range
          <InfoTooltip content="Stacked bar showing the distribution of readings across 5 glucose zones. Left = lowest, right = highest. The green zone (70–180) is the target range." />
        </h4>
        <TIRBar metrics={metrics} />
      </div>

      <div style={{ display: 'flex', gap: 0, marginBottom: 16 }}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '8px 20px',
              background: tab === t.id ? '#4a9eff' : '#1a1a1a',
              color: tab === t.id ? '#fff' : '#aaa',
              border: 'none',
              borderRadius: i === 0 ? '8px 0 0 8px' : i === tabs.length - 1 ? '0 8px 8px 0' : 0,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: tab === t.id ? 600 : 400,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'glucose' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 20 }}>
            <h4 style={{ margin: '0 0 4px', color: '#ccc', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>
              Average BG by Hour of Day
              <InfoTooltip content="Mean blood glucose for each hour of the day, averaged across all data in the selected period — not just the past 24 hours. Shows your typical daily glucose pattern." />
            </h4>
            <p style={{ margin: '0 0 12px', fontSize: 11, color: '#555' }}>
              Daily pattern averaged across all data · not just the past 24h
            </p>
            <HourlyCurve
              hourlyMeans={metrics.hourly_means}
              hourlyMedians={metrics.hourly_medians}
              hourlyP25={metrics.hourly_p25}
              hourlyP75={metrics.hourly_p75}
            />
          </div>
          <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 20 }}>
            {days < 21 ? (
              <>
                <h4 style={{ margin: '0 0 12px', color: '#ccc', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>Daily Breakdown</h4>
                <DailyTrend data={metrics.daily_trend} />
              </>
            ) : (
              <>
                <h4 style={{ margin: '0 0 12px', color: '#ccc', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>Weekly Trend (last 13 weeks)</h4>
                <WeeklyTrend data={metrics.weekly_trend} days={days} />
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'meals' && meals && <MealDeepDive meals={meals} logsCarbsAtMealEnd={logsCarbsAtMealEnd} />}
      {tab === 'meals' && !meals && (
        <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 20, color: '#888' }}>
          No meal data available.
        </div>
      )}

      {tab === 'glossary' && <GlossaryView />}
    </div>
  )
}
