import type { PumpSettings } from '../types/api'
import { InfoTooltip } from './InfoTooltip'

interface Props {
  settings: PumpSettings
  onChange: (patch: Partial<PumpSettings>) => void
  onCheck: () => void
  checking: boolean
}

const isX2 = (s: PumpSettings) => s.pump_model === 'tslim_x2' || s.pump_model === 'mobi'

function Field({
  label, value, onChange, locked, step = 0.1, unit, tooltip
}: {
  label: string
  value: number
  onChange: (v: number) => void
  locked?: boolean
  step?: number
  unit?: string
  tooltip?: string
}) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: 'flex', alignItems: 'center', fontSize: 13, color: '#aaa', marginBottom: 4, gap: 2 }}>
        {label}
        {tooltip && <InfoTooltip content={tooltip} below />}
        {locked && <span style={{ fontSize: 11, color: '#666', marginLeft: 6 }}>🔒 locked</span>}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="number"
          value={value}
          step={step}
          disabled={locked}
          onChange={e => onChange(parseFloat(e.target.value))}
          style={{
            background: locked ? '#1a1a1a' : '#2a2a2a',
            border: '1px solid #444',
            borderRadius: 6,
            padding: '6px 10px',
            color: locked ? '#666' : '#fff',
            width: 100,
            fontSize: 14,
          }}
        />
        {unit && <span style={{ color: '#888', fontSize: 13 }}>{unit}</span>}
      </div>
    </div>
  )
}

function Toggle({ label, hint, checked, onChange }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
      <div
        onClick={() => onChange(!checked)}
        style={{
          width: 36, height: 20, borderRadius: 10, marginTop: 2, flexShrink: 0,
          background: checked ? '#4a9eff' : '#444',
          position: 'relative', transition: 'background 0.2s', cursor: 'pointer',
        }}
      >
        <div style={{
          position: 'absolute', top: 2, left: checked ? 18 : 2,
          width: 16, height: 16, borderRadius: '50%', background: '#fff',
          transition: 'left 0.2s',
        }} />
      </div>
      <div>
        <div style={{ fontSize: 13, color: '#ccc' }}>{label}</div>
        {hint && <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>{hint}</div>}
      </div>
    </label>
  )
}

export function SettingsForm({ settings, onChange, onCheck, checking }: Props) {
  const locked = isX2(settings)

  return (
    <div style={{ background: '#1a1a1a', borderRadius: 12, padding: 24, marginTop: 24 }}>
      <h3 style={{ margin: '0 0 20px', color: '#fff' }}>Pump Settings</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
        <Field
          label="Basal rate" value={settings.basal_u_hr} onChange={v => onChange({ basal_u_hr: v })} step={0.05} unit="U/hr"
          tooltip="Background insulin delivered continuously, regardless of meals. Typically 40–50% of your TDD. Used to keep BG stable overnight and between meals."
        />
        <Field
          label="ISF (1:X)" value={settings.isf} onChange={v => onChange({ isf: v })} step={1} unit="mg/dL/U"
          tooltip="Insulin Sensitivity Factor — how many mg/dL one unit of insulin drops your BG. Example: 1:45 means 1U lowers BG by 45 mg/dL. The 1700 rule estimates this as 1700 ÷ TDD."
        />
        <Field
          label="ICR (1:X)" value={settings.icr} onChange={v => onChange({ icr: v })} step={0.5} unit="g/U"
          tooltip="Insulin-to-Carb Ratio — grams of carbohydrate covered by one unit of insulin. Example: 1:12 means 1U covers 12g carbs. The 500 rule estimates this as 500 ÷ TDD."
        />
        <Field
          label="TDD" value={settings.tdd_u_day} onChange={v => onChange({ tdd_u_day: v })} step={1} unit="U/day"
          tooltip="Total Daily Dose — total insulin delivered in 24 hours (basal + all boluses). Used to estimate ISF and ICR via the 1700 and 500 rules. Use your pump's reported average."
        />
        <Field
          label="DIA" value={settings.dia_hours} onChange={v => onChange({ dia_hours: v })} locked={locked} step={0.5} unit="hrs"
          tooltip="Duration of Insulin Action — how long insulin stays active in the body. Your pump uses this to calculate IOB (insulin on board). If set longer than actual duration, it creates phantom IOB that reduces subsequent boluses."
        />
        <Field
          label="Target BG" value={settings.target_bg} onChange={v => onChange({ target_bg: v })} locked={locked} unit="mg/dL"
          tooltip="The blood glucose target your pump algorithm aims for. Lower targets generally mean tighter control but less buffer before hypoglycemia. Some pumps lock this value."
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 8 }}>
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 13, color: '#aaa', marginBottom: 4 }}>
            Insulin type
            <InfoTooltip content="Affects how quickly insulin starts working and how long it lasts. Faster insulins (Lyumjev, Fiasp) peak in 30–45 min; standard insulins (Humalog, Novolog) peak in 60–90 min. Used to estimate appropriate DIA and interpret bolus timing." below />
          </label>
          <select
            value={settings.insulin_type}
            onChange={e => onChange({ insulin_type: e.target.value as PumpSettings['insulin_type'] })}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, padding: '6px 10px', color: '#fff', fontSize: 14 }}
          >
            <option value="lyumjev">Lyumjev</option>
            <option value="humalog">Humalog</option>
            <option value="novolog">Novolog</option>
            <option value="fiasp">Fiasp</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 13, color: '#aaa', marginBottom: 4 }}>
            Pump model
            <InfoTooltip content="Some pumps lock settings like DIA and target BG — changing pump model updates which fields are editable and affects which advisory rules apply." below />
          </label>
          <select
            value={settings.pump_model}
            onChange={e => onChange({ pump_model: e.target.value as PumpSettings['pump_model'] })}
            style={{ background: '#2a2a2a', border: '1px solid #444', borderRadius: 6, padding: '6px 10px', color: '#fff', fontSize: 14 }}
          >
            <option value="tslim_x2">t:slim X2</option>
            <option value="mobi">Tandem Mobi</option>
            <option value="twiist">twiist</option>
            <option value="ilet">iLet</option>
            <option value="780g">Medtronic 780G</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 24, marginTop: 16, flexWrap: 'wrap' }}>
        <Toggle
          label="Automated pump system (APS)"
          hint="Control-IQ, AAPS, Loop, Omnipod 5, etc."
          checked={settings.uses_aps}
          onChange={v => onChange({ uses_aps: v })}
        />
        <Toggle
          label="Log carbs at end of meal"
          hint="On = carbs logged when done eating (not when starting). Affects bolus timing analysis."
          checked={settings.logs_carbs_at_meal_end}
          onChange={v => onChange({ logs_carbs_at_meal_end: v })}
        />
      </div>

      <button
        onClick={onCheck}
        disabled={checking}
        style={{
          marginTop: 20,
          padding: '10px 24px',
          background: checking ? '#333' : '#4a9eff',
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          cursor: checking ? 'not-allowed' : 'pointer',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {checking ? 'Checking...' : 'Check my settings'}
      </button>
    </div>
  )
}
