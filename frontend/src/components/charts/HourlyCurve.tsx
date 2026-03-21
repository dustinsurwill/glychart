import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer
} from 'recharts'

interface Props {
  hourlyMeans: (number | null)[]
  hourlyMedians?: (number | null)[]
  hourlyP25?: (number | null)[]
  hourlyP75?: (number | null)[]
}

function formatHour(h: number): string {
  if (h === 0) return '12am'
  if (h === 12) return '12pm'
  if (h < 12) return `${h}am`
  return `${h - 12}pm`
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div style={{
      background: '#1a1a1a', border: '1px solid #444', borderRadius: 8,
      padding: '10px 14px', fontSize: 12, color: '#ccc',
    }}>
      <div style={{ color: '#fff', marginBottom: 6, fontWeight: 600 }}>{label}</div>
      {d.median != null && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20 }}>
          <span>Median</span><span style={{ color: '#4a9eff' }}>{d.median.toFixed(0)} mg/dL</span>
        </div>
      )}
      {d.p25 != null && d.p75 != null && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20 }}>
          <span>25–75%</span><span style={{ color: '#aaa' }}>{d.p25.toFixed(0)}–{d.p75.toFixed(0)}</span>
        </div>
      )}
      {d.mean != null && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20 }}>
          <span>Mean</span><span style={{ color: '#888' }}>{d.mean.toFixed(0)}</span>
        </div>
      )}
    </div>
  )
}

export function HourlyCurve({ hourlyMeans, hourlyMedians, hourlyP25, hourlyP75 }: Props) {
  const hasPercentiles = hourlyP25 && hourlyP75 && hourlyMedians

  const data = hourlyMeans.map((mean, i) => ({
    hour: i,
    label: formatHour(i),
    mean,
    median: hasPercentiles ? hourlyMedians![i] : null,
    p25: hasPercentiles ? hourlyP25![i] : null,
    p75: hasPercentiles ? hourlyP75![i] : null,
  }))

  return (
    <div>
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" />
          <XAxis
            dataKey="label"
            ticks={['12am', '6am', '12pm', '6pm']}
            tick={{ fill: '#aaa', fontSize: 11 }}
          />
          <YAxis domain={[60, 280]} tick={{ fill: '#aaa', fontSize: 11 }} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={70} stroke="#D85A30" strokeDasharray="4 4" />
          <ReferenceLine y={180} stroke="#BA7517" strokeDasharray="4 4" />

          {hasPercentiles ? (
            <>
              {/* p75 filled area — drawn first (bottom layer) */}
              <Area
                type="monotone"
                dataKey="p75"
                stroke="none"
                fill="#4a9eff22"
                connectNulls={false}
                dot={false}
                legendType="none"
                isAnimationActive={false}
              />
              {/* p25 filled with background color — masks the area below p25 */}
              <Area
                type="monotone"
                dataKey="p25"
                stroke="none"
                fill="#111"
                connectNulls={false}
                dot={false}
                legendType="none"
                isAnimationActive={false}
              />
              {/* Median line */}
              <Line
                type="monotone"
                dataKey="median"
                stroke="#4a9eff"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
                legendType="none"
              />
            </>
          ) : (
            <Area
              type="monotone"
              dataKey="mean"
              stroke="#4a9eff"
              fill="#4a9eff22"
              connectNulls={false}
              dot={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
      {hasPercentiles && (
        <div style={{ fontSize: 11, color: '#555', marginTop: 4, textAlign: 'right' }}>
          Line = median · shaded band = 25th–75th percentile
        </div>
      )}
    </div>
  )
}
