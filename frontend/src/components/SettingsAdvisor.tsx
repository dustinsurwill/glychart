import type { Flag } from '../types/api'

interface Props {
  flags: Flag[]
  advisorDays?: number
}

const SEVERITY_COLORS = {
  action:  { border: '#e55', title: '#e55' },
  warning: { border: '#BA7517', title: '#BA7517' },
  info:    { border: '#4a9eff', title: '#4a9eff' },
}

function FlagCard({ flag }: { flag: Flag }) {
  const colors = SEVERITY_COLORS[flag.severity]
  return (
    <div style={{
      background: '#1a1a1a',
      borderRadius: 10,
      padding: '16px 20px',
      borderLeft: `4px solid ${colors.border}`,
      marginBottom: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={{ fontWeight: 700, color: colors.title, fontSize: 15 }}>{flag.title}</span>
        {flag.locked && <span style={{ fontSize: 12, color: '#666' }}>🔒</span>}
        <span style={{
          marginLeft: 'auto',
          fontSize: 11,
          color: colors.title,
          background: colors.border + '22',
          padding: '2px 8px',
          borderRadius: 10,
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}>
          {flag.severity}
        </span>
      </div>
      <p style={{ color: '#ccc', fontSize: 14, lineHeight: 1.6, margin: '0 0 8px' }}>{flag.detail}</p>
      {flag.formula && (
        <pre style={{
          background: '#111',
          borderRadius: 6,
          padding: '8px 12px',
          fontSize: 12,
          color: '#7dd',
          margin: '8px 0',
          overflowX: 'auto',
          whiteSpace: 'pre-wrap',
        }}>
          {flag.formula}
        </pre>
      )}
      {flag.suggestion && (
        <div style={{ background: '#222', borderRadius: 6, padding: '10px 12px', fontSize: 13, color: '#aaa', marginTop: 8 }}>
          <strong style={{ color: '#fff' }}>Suggestion:</strong> {flag.suggestion}
        </div>
      )}
    </div>
  )
}

function GuidanceCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: '#1a1a1a',
      borderRadius: 10,
      padding: '16px 20px',
      borderLeft: '4px solid #555',
      marginBottom: 12,
    }}>
      <h4 style={{ margin: '0 0 10px', color: '#ddd', fontSize: 14 }}>{title}</h4>
      <div style={{ color: '#aaa', fontSize: 14, lineHeight: 1.7 }}>{children}</div>
    </div>
  )
}

export function SettingsAdvisor({ flags, advisorDays }: Props) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 20 }}>
        <h3 style={{ margin: 0, color: '#fff' }}>Settings Advisor</h3>
        {advisorDays && flags.length > 0 && (
          <span style={{ fontSize: 12, color: '#555' }}>
            Data-driven flags based on last {advisorDays === 180 ? '6 months' : `${advisorDays} days`}
          </span>
        )}
      </div>

      {flags.length === 0 && (
        <p style={{ color: '#888' }}>No flags — enter your pump settings and click "Check my settings."</p>
      )}

      {flags.map((flag, i) => <FlagCard key={i} flag={flag} />)}

      <div style={{ borderTop: '1px solid #333', margin: '32px 0 20px' }}>
        <h3 style={{ margin: '20px 0 16px', color: '#ccc', fontSize: 16 }}>Situational guidance</h3>
        <p style={{ color: '#666', fontSize: 13, margin: '0 0 16px' }}>
          These scenarios can't be derived from data — reference cards for edge cases.
        </p>
      </div>

      <GuidanceCard title="When you don't know how much you'll eat">
        <p>Split the bolus. Take a conservative partial dose (roughly half your estimate) when you sit down. Top up mid-meal or after when the full amount is clearer.</p>
        <p>A rough early bolus blunts the early spike better than a precise late one. At minimum, bolus for your "floor" — the least you'll definitely eat — upfront.</p>
      </GuidanceCard>

      <GuidanceCard title="When BG is low or falling before a meal">
        <p><strong style={{ color: '#ddd' }}>Trending down:</strong> Eat 15–20g fast carbs first, confirm an upward trend (~15–20 min), then eat and bolus normally at the start of the meal.</p>
        <p><strong style={{ color: '#ddd' }}>Stable at 70–80:</strong> Eat first, bolus 15–20 min into the meal — this intentionally gives food a head start. Consider reducing the dose 10–20% and/or activating exercise mode temporarily to let BG rise before the algorithm starts correcting.</p>
      </GuidanceCard>

      <GuidanceCard title="Getting the most from exercise mode (target 180)">
        <ul style={{ margin: '0 0 0 16px', padding: 0 }}>
          <li>Activate <strong style={{ color: '#ddd' }}>60–90 min before</strong> planned activity, not at the start</li>
          <li>Also useful for: pre-meal lows, unknown absorption meals, any time you need the algorithm to tolerate a higher BG temporarily</li>
          <li>Deactivate <strong style={{ color: '#ddd' }}>within 1–2 hours of finishing</strong> — leaving it on masks post-exercise rebound highs that need correction</li>
          <li>With Lyumjev clearing in 3–4h, any bolus within that window before exercise factors into your low risk during activity</li>
        </ul>
      </GuidanceCard>
    </div>
  )
}
