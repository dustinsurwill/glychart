import useSWR from 'swr'
import axios from 'axios'

const fetcher = (url: string) => axios.get(url).then(r => r.data)

export function useMetrics(sessionId: string | null, days = 90) {
  return useSWR(
    sessionId ? `/api/metrics?session_id=${sessionId}&days=${days}` : null,
    fetcher
  )
}

export function useMeals(sessionId: string | null, days = 90) {
  return useSWR(
    sessionId ? `/api/meals?session_id=${sessionId}&days=${days}` : null,
    fetcher
  )
}
