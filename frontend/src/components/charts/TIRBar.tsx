import type { GlucoseMetrics } from '../../types/api'

const BG_COLORS = {
  veryLow:  '#A32D2D',
  low:      '#D85A30',
  inRange:  '#3B6D11',
  high:     '#BA7517',
  veryHigh: '#993C1D',
}

interface Props {
  metrics: GlucoseMetrics
}

export function TIRBar({ metrics }: Props) {
  const zones = [
    { label: '<54', pct: metrics.tbr_lt54_pct, color: BG_COLORS.veryLow },
    { label: '54–69', pct: Math.max(0, metrics.tbr_lt70_pct - metrics.tbr_lt54_pct), color: BG_COLORS.low },
    { label: '70–180', pct: metrics.tir_pct, color: BG_COLORS.inRange },
    { label: '181–250', pct: Math.max(0, metrics.tar_gt180_pct - metrics.tar_gt250_pct), color: BG_COLORS.high },
    { label: '>250', pct: metrics.tar_gt250_pct, color: BG_COLORS.veryHigh },
  ]

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', height: 40, borderRadius: 4, overflow: 'hidden' }}>
        {zones.map(z => (
          <div
            key={z.label}
            style={{
              width: `${z.pct}%`,
              background: z.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: z.pct > 5 ? undefined : 0,
              overflow: 'hidden',
            }}
          >
            {z.pct > 5 && (
              <span style={{ color: '#fff', fontSize: 12, fontWeight: 600 }}>
                {z.pct.toFixed(1)}%
              </span>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' }}>
        {zones.map(z => (
          <div key={z.label} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
            <div style={{ width: 12, height: 12, background: z.color, borderRadius: 2 }} />
            <span>{z.label}: {z.pct.toFixed(1)}%</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>Target: &gt;70% in range (70–180 mg/dL)</div>
    </div>
  )
}
