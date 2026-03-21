# Phase 4 — React frontend

**Goal:** A local web UI that uploads the xDrip ZIP, displays the dashboard, and shows the settings advisor.

**Estimated time:** ~1 week  
**Deliverable:** `npm run build` produces a working static site; `npm run dev` hot-reloads against the Phase 3 API

---

## Setup

```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install recharts swr axios
```

**`vite.config.ts`** — proxy `/api` to backend:
```typescript
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000'
    }
  }
})
```

---

## App shell (`App.tsx`)

Three views, no router library needed (single-page, state-driven):
```
'upload'   → FileUpload + SettingsForm
'dashboard' → Dashboard + MealDeepDive tabs
'advisor'  → SettingsAdvisor
```

State:
```typescript
const [view, setView] = useState<'upload' | 'dashboard' | 'advisor'>('upload')
const [sessionId, setSessionId] = useState<string | null>(null)
```

---

## Components

### `FileUpload.tsx`
- Drag-and-drop zone (dashed border, `onDrop` handler)
- Accepts `.zip` only — validate client-side before POST
- `POST /api/upload` with `FormData`
- On success: stores `session_id`, shows date range + reading count, navigates to dashboard
- On error: shows API error message inline

### `SettingsForm.tsx`
- Fields: Basal (U/hr), ISF (1:X), ICR (1:X), TDD (U/day), DIA (hrs), Target BG, Insulin type, Pump model
- All persisted to `localStorage` key `'glychart_settings'` on change
- Restored from localStorage on mount
- "Check my settings" button → calls `/api/settings/check`, navigates to advisor view
- Locked fields (DIA, Target BG for X2) displayed as read-only with a lock badge

### `Dashboard.tsx`
Layout (top to bottom):
1. Metric cards row — Mean BG, GMI, Std Dev, TIR%
2. `TIRBar` — full-width horizontal stacked bar
3. `HourlyCurve` — 24h AreaChart
4. `WeeklyTrend` — bar chart, last 13 weeks
5. Tab: "Glucose" / "Meals" — switches lower section

### `TIRBar.tsx`
```typescript
// Five zones, left to right: <54, 54-69, 70-180, 181-250, >250
// Colors: #A32D2D, #D85A30, #3B6D11, #BA7517, #993C1D
// Show percentage label inside each zone if > 5%
// Below bar: "Target: >70% in range"
```

### `HourlyCurve.tsx`
```typescript
// Recharts AreaChart
// X: hours 0–23, formatted as "12am", "6am", "12pm", "6pm"
// Y: BG mg/dL, domain [60, 280]
// Reference lines: 70 (dashed red), 180 (dashed orange)
// Tooltip: hour + mean BG
```

### `MealDeepDive.tsx`
Layout:
1. Metric cards: Mean pre-meal BG, Mean peak BG, Mean excursion, Mean bolus delay
2. Excursion histogram (BarChart)
3. Timing note: "You bolus on average X min after finishing your meal. With Lyumjev onset ~15 min, insulin action starts ~Y min after your last bite."

### `SettingsAdvisor.tsx`
- One card per `Flag`, styled by severity:
  - `action`: left border red, title in red
  - `warning`: left border amber
  - `info`: left border blue
- Each card shows: title, detail, formula (monospace), suggestion
- Locked settings show a lock icon next to the title
- Sort order: action → warning → info

---

## `hooks/useSettings.ts`

```typescript
const STORAGE_KEY = 'glychart_settings'

export function useSettings() {
  const [settings, setSettings] = useState<PumpSettings>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : DEFAULT_SETTINGS
  })

  const updateSettings = (patch: Partial<PumpSettings>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  return { settings, updateSettings }
}
```

## `hooks/useMetrics.ts`

```typescript
// Use SWR for caching and revalidation
import useSWR from 'swr'
import axios from 'axios'

export function useMetrics(sessionId: string | null, days = 90) {
  return useSWR(
    sessionId ? `/api/metrics?session_id=${sessionId}&days=${days}` : null,
    url => axios.get(url).then(r => r.data)
  )
}
```

---

## Colour palette for charts

Match the dashboard widget from the analysis session:
```typescript
export const BG_COLORS = {
  veryLow:  '#A32D2D',
  low:      '#D85A30',
  inRange:  '#3B6D11',
  high:     '#BA7517',
  veryHigh: '#993C1D',
}

export const FLAG_COLORS = {
  action:  'var(--color-danger)',
  warning: '#BA7517',
  info:    'var(--color-info)',
}
```

---

## Definition of done

- [ ] `npm run dev` loads without console errors
- [ ] Full flow works: upload ZIP → dashboard loads with real data → settings advisor shows flags
- [ ] Settings persist across page refresh via localStorage
- [ ] Charts render correctly at 1280px and 768px viewport widths
- [ ] Locked settings visually distinguished (lock badge, disabled input)
- [ ] All API errors surface as inline UI messages, not console logs
- [ ] `npm run build` completes with no TypeScript errors

---

## Contextual guidance cards (SettingsAdvisor addition)

Below the flag-based advisor, render a static "Situational guidance" section — three cards covering edge cases that can't be derived from data alone. These are not flags (no severity), just reference cards the user can consult.

### Card 1 — Bolus timing: unknown meal size
**Title:** When you don't know how much you'll eat
**Content:** Split the bolus. Take a conservative partial dose (roughly half your estimate) when you sit down. Top up mid-meal or after when the full amount is clearer. A rough early bolus blunts the early spike better than a precise late one. Worst case: bolus for your "floor" — the minimum you'll definitely eat regardless — upfront.

### Card 2 — Bolus timing: BG is 70–80 or trending down
**Title:** When BG is low or falling before a meal
**Content:** Don't bolus yet. If trending down: eat 15–20g fast carbs first, confirm an upward trend (~15–20 min), then eat and bolus normally at the start of the meal. If stable at 70–80: eat first, bolus 15–20 min into the meal — this intentionally gives food a head start. Consider reducing the dose 10–20% and/or activating exercise mode temporarily to let BG rise before the algorithm starts correcting.

### Card 3 — Exercise mode: strategic use
**Title:** Getting the most from exercise mode (target 180)
**Content:**
- Activate 60–90 min before planned activity, not at the start
- Also useful for: pre-meal lows, unknown absorption meals, any time you need the algorithm to tolerate a higher BG temporarily
- Deactivate within 1–2 hours of finishing activity — leaving it on masks post-exercise rebound highs that need correction
- With Lyumjev clearing in 3–4h, any bolus within that window before exercise factors into your low risk during activity

### Implementation note
These cards are hardcoded in the frontend — no API call. They belong in `SettingsAdvisor.tsx` below the dynamic flag list, separated by a section label "Situational guidance."
