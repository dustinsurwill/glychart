import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Cell, Tooltip
} from 'recharts'
import type { DailyPoint } from '../../types/api'

interface Props {
  data: DailyPoint[]
}

const DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function fmtDayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  return `${DAY_ABBR[d.getDay()]} ${MONTH_ABBR[d.getMonth()]} ${d.getDate()}`
}

function isToday(dateStr: string): boolean {
  const today = new Date()
  return dateStr === today.toISOString().slice(0, 10)
}

const CustomTooltip = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  return (
    <div style={{
      background: '#1a1a1a', border: '1px solid #444', borderRadius: 8,
      padding: '10px 14px', fontSize: 12, color: '#ccc', minWidth: 160,
    }}>
      <div style={{ color: '#fff', marginBottom: 6, fontWeight: 600 }}>{fmtDayLabel(d.date)}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#3B6D11' }}>
        <span>TIR</span><span style={{ color: '#fff' }}>{d.tir.toFixed(1)}%</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#BA7517' }}>
        <span>TAR</span><span style={{ color: '#fff' }}>{d.tar.toFixed(1)}%</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, color: '#D85A30' }}>
        <span>TBR</span><span style={{ color: '#fff' }}>{d.tbr.toFixed(1)}%</span>
      </div>
      <div style={{ color: '#666', marginTop: 6, fontSize: 11 }}>{d.reading_count} readings</div>
      {isToday(d.date) && <div style={{ color: '#4a9eff', marginTop: 4, fontSize: 11 }}>← today (partial)</div>}
    </div>
  )
}

export function DailyTrend({ data }: Props) {
  const todayStr = new Date().toISOString().slice(0, 10)

  const enriched = data.map(d => ({
    ...d,
    label: `${DAY_ABBR[new Date(d.date + 'T12:00:00').getDay()]} ${new Date(d.date + 'T12:00:00').getDate()}`,
    isToday: d.date === todayStr,
  }))

  return (
    <div>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={enriched} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis dataKey="label" tick={{ fill: '#aaa', fontSize: 10 }} />
          <YAxis domain={[0, 100]} tick={{ fill: '#aaa', fontSize: 11 }} unit="%" />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="tir" name="TIR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.isToday ? '#2d5209' : '#3B6D11'}
                stroke={e.isToday ? '#7aff4a' : 'none'} strokeWidth={e.isToday ? 2 : 0} />
            ))}
          </Bar>
          <Bar dataKey="tar" name="TAR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.isToday ? '#8a5510' : '#BA7517'}
                stroke={e.isToday ? '#7aff4a' : 'none'} strokeWidth={e.isToday ? 2 : 0} />
            ))}
          </Bar>
          <Bar dataKey="tbr" name="TBR" stackId="a" isAnimationActive={false}>
            {enriched.map((e, i) => (
              <Cell key={i} fill={e.isToday ? '#a04020' : '#D85A30'}
                stroke={e.isToday ? '#7aff4a' : 'none'} strokeWidth={e.isToday ? 2 : 0} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div style={{ fontSize: 11, color: '#555', marginTop: 4, textAlign: 'right' }}>
        Green outline = today (partial data) · hover for details
      </div>
    </div>
  )
}
