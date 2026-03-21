import { useState } from 'react'
import axios from 'axios'
import { FileUpload } from './components/FileUpload'
import { SettingsForm } from './components/SettingsForm'
import { Dashboard } from './components/Dashboard'
import { SettingsAdvisor } from './components/SettingsAdvisor'
import { useMetrics, useMeals } from './hooks/useMetrics'
import { useSettings } from './hooks/useSettings'
import type { UploadResponse, Flag, SettingsReport } from './types/api'

type View = 'upload' | 'dashboard' | 'advisor'

export default function App() {
  const [view, setView] = useState<View>('upload')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [uploadInfo, setUploadInfo] = useState<UploadResponse | null>(null)
  const [flags, setFlags] = useState<Flag[]>([])
  const [checking, setChecking] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [days, setDays] = useState(90)
  const [advisorDays, setAdvisorDays] = useState(90)

  const { settings, updateSettings } = useSettings()
  const { data: metrics } = useMetrics(sessionId, days)
  const { data: meals } = useMeals(sessionId, days)

  const handleUpload = (resp: UploadResponse) => {
    setSessionId(resp.session_id)
    setUploadInfo(resp)
    setView('dashboard')
  }

  const handleCheckSettings = async () => {
    setChecking(true)
    setApiError(null)
    try {
      const resp = await axios.post<SettingsReport>('/api/settings/check', {
        settings,
        session_id: sessionId,
        days: advisorDays,
      })
      setFlags(resp.data.flags)
      setView('advisor')
    } catch (e: any) {
      setApiError(e.response?.data?.detail ?? 'Settings check failed')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#111',
      color: '#fff',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>
      {/* Header */}
      <div style={{
        borderBottom: '1px solid #222',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        height: 56,
        position: 'sticky',
        top: 0,
        background: '#111',
        zIndex: 100,
      }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#fff' }}>
          Glychart
        </h1>
        <nav style={{ display: 'flex', gap: 4 }}>
          {[
            { id: 'upload' as View, label: 'Upload' },
            { id: 'dashboard' as View, label: 'Dashboard', disabled: !sessionId },
            { id: 'advisor' as View, label: 'Advisor' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => !item.disabled && setView(item.id)}
              disabled={item.disabled}
              style={{
                padding: '6px 14px',
                background: view === item.id ? '#4a9eff22' : 'transparent',
                color: item.disabled ? '#444' : view === item.id ? '#4a9eff' : '#aaa',
                border: 'none',
                borderRadius: 6,
                cursor: item.disabled ? 'not-allowed' : 'pointer',
                fontSize: 14,
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
        {uploadInfo && (
          <div style={{ marginLeft: 'auto', fontSize: 12, color: '#666' }}>
            {uploadInfo.reading_count.toLocaleString()} readings ·{' '}
            {uploadInfo.date_range[0].slice(0, 10)} – {uploadInfo.date_range[1].slice(0, 10)}
          </div>
        )}
      </div>

      {/* Main content */}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px' }}>
        {view === 'upload' && (
          <div>
            <FileUpload onUpload={handleUpload} />
            <SettingsForm
              settings={settings}
              onChange={updateSettings}
              onCheck={handleCheckSettings}
              checking={checking}
            />
            {apiError && <p style={{ color: '#e55', marginTop: 12 }}>{apiError}</p>}
          </div>
        )}

        {view === 'dashboard' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
              <span style={{ fontSize: 13, color: '#888' }}>Period:</span>
              {[7, 14, 30, 90, 180, 365].map(d => (
                <button
                  key={d}
                  onClick={() => setDays(d)}
                  style={{
                    padding: '4px 12px',
                    background: days === d ? '#4a9eff' : '#1a1a1a',
                    color: days === d ? '#fff' : '#888',
                    border: '1px solid',
                    borderColor: days === d ? '#4a9eff' : '#333',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  {d === 365 ? '1y' : d === 180 ? '6mo' : d === 90 ? '90d' : `${d}d`}
                </button>
              ))}
            </div>
            {metrics
              ? <Dashboard metrics={metrics} meals={meals ?? null} logsCarbsAtMealEnd={settings.logs_carbs_at_meal_end} days={days} />
              : <div style={{ color: '#888', textAlign: 'center', padding: 64 }}>Loading...</div>
            }
          </>
        )}

        {view === 'advisor' && (
          <div>
            <SettingsForm
              settings={settings}
              onChange={updateSettings}
              onCheck={handleCheckSettings}
              checking={checking}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
              <span style={{ fontSize: 13, color: '#888' }}>Analysis period:</span>
              {[14, 30, 90, 180].map(d => (
                <button
                  key={d}
                  onClick={() => setAdvisorDays(d)}
                  style={{
                    padding: '4px 12px',
                    background: advisorDays === d ? '#4a9eff' : '#1a1a1a',
                    color: advisorDays === d ? '#fff' : '#888',
                    border: '1px solid',
                    borderColor: advisorDays === d ? '#4a9eff' : '#333',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 13,
                  }}
                >
                  {d === 180 ? '6mo' : `${d}d`}
                </button>
              ))}
              <span style={{ fontSize: 11, color: '#555' }}>
                — affects bolus timing and basal drift analysis
              </span>
            </div>
            {apiError && <p style={{ color: '#e55', marginTop: 8 }}>{apiError}</p>}
            <div style={{ marginTop: 24 }}>
              <SettingsAdvisor flags={flags} advisorDays={advisorDays} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
