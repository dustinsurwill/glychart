import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, Cell
} from 'recharts'
import type { WeeklyPoint } from '../../types/api'

interface Props {
  data: WeeklyPoint[]
  days: number
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function addDays(dateStr: string, n: number): Date {
  const d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return d
}

function fmtDate(d: Date): string {
  return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`
}

function fmtShort(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  return `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}`
}

function isCurrentWeek(weekStart: string): boolean {
  const today = new Date()
  const start = new Date(weekStart + 'T12:00:00')
  const end = addDays(weekStart, 6)
  return today >= start && today <= end
}

export function WeeklyTrend({ data, days }: Props) {
  if (data.length === 0) return null

  // For very short periods, weekly bars are misleading — show a note instead
  if (days < 21) {
    return (
      <div style={{
        padding: '24px 16px',
        textAlign: 'center',
        color: '#666',
        fontSize: 13,
        background: '#111',
        borderRadius: 8,
      }}>
        Weekly trend isn't meaningful for {days}-day periods.
        <br />
        <span style={{ color: '#555' }}>Switch to 30d or longer to see week-by-week breakdown.</span>
      </div>
    )
  }

  const recent = data.slice(-13)
  const enriched = recent.map(w => {
    const weekEnd = addDays(w.week_start, 6)
    const partial = isCurrentWeek(w.week_start)
    const dayOfWeekStart = DAY_NAMES[new Date(w.week_start + 'T12:00:00').getDay()]
    const dayOfWeekEnd = DAY_NAMES[weekEnd.getDay()]
    return {
      ...w,
      partial,
      label: fmtShort(w.week_start),
      tooltipRange: `${dayOfWeekStart} ${fmtDate(new Date(w.week_start + 'T12:00:00'))} – ${dayOfWeekEnd} ${fmtDate(weekEnd)}${partial ? ' (partial)' : ''}`,
    }
  })

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null
    const d = payload[0]?.payload
    return (
      <div style={{
        background: '#1a1a1a', border: '1px solid #444', borderRadius: 8,
        padding: '10px 14px', fontSize: 12, color: '#ccc', minWidth: 190,
      }}>
        <div style={{ color: '#fff', marginBottom: 6, fontWeight: 600 }}>{d.tooltipRange}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#3B6D11' }}>
          <span>TIR</span><span style={{ color: '#fff' }}>{d.tir.toFixed(1)}%</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#BA7517' }}>
          <span>TAR</span><span style={{ color: '#fff' }}>{d.tar.toFixed(1)}%</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#D85A30' }}>
          <span>TBR</span><span style={{ color: '#fff' }}>{d.tbr.toFixed(1)}%</span>
        </div>
        <div style={{ color: '#666', marginTop: 6, fontSize: 11 }}>
          Mean {d.mean_bg.toFixed(0)} mg/dL · GMI {d.gmi.toFixed(1)}%
        </div>
        {d.partial && (
          <div style={{ color: '#4a9eff', marginTop: 4, fontSize: 11 }}>← partial week (through today)</div>
        )}
      </div>
    )
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={enriched} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis
            dataKey="label"
            tick={{ fill: '#aaa', fontSize: 10 }}
          />
          <YAxis domain={[0, 100]} tick={{ fill: '#aaa', fontSize: 11 }} unit="%" />
          <RechartsTooltip content={<CustomTooltip />} />
          <Bar dataKey="tir" name="TIR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.partial ? '#2d5209' : '#3B6D11'}
                stroke={e.partial ? '#7aff4a' : 'none'} strokeWidth={e.partial ? 2 : 0} />
            ))}
          </Bar>
          <Bar dataKey="tar" name="TAR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.partial ? '#8a5510' : '#BA7517'}
                stroke={e.partial ? '#7aff4a' : 'none'} strokeWidth={e.partial ? 2 : 0} />
            ))}
          </Bar>
          <Bar dataKey="tbr" name="TBR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.partial ? '#a04020' : '#D85A30'}
                stroke={e.partial ? '#7aff4a' : 'none'} strokeWidth={e.partial ? 2 : 0} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div style={{ fontSize: 11, color: '#555', marginTop: 4, textAlign: 'right' }}>
        <span style={{ color: '#7aff4a' }}>Green outline</span> = current week (partial data, includes today) · hover for exact dates
      </div>
    </div>
  )
}
