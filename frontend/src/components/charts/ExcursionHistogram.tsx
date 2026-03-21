import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts'
import type { HistogramBucket } from '../../types/api'

interface Props {
  data: HistogramBucket[]
}

export function ExcursionHistogram({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
        <XAxis dataKey="label" tick={{ fill: '#aaa', fontSize: 11 }} />
        <YAxis tick={{ fill: '#aaa', fontSize: 11 }} />
        <Tooltip
          contentStyle={{ background: '#1a1a1a', border: '1px solid #444', borderRadius: 4 }}
          labelStyle={{ color: '#fff' }}
          formatter={(val) => [val, 'Meals']}
        />
        <Bar dataKey="count" name="Meals" fill="#4a9eff" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
