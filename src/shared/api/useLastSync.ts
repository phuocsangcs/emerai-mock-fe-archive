import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

/** Time of the last successful data refresh and whether the last request failed (connection chip). */
export function useLastSync() {
  const client = useQueryClient()
  const [state, setState] = useState<{ at: number; offline: boolean }>({ at: Date.now(), offline: false })
  useEffect(
    () =>
      client.getQueryCache().subscribe((e) => {
        if (e.type !== 'updated') return
        if (e.action.type === 'success') setState({ at: Date.now(), offline: false })
        if (e.action.type === 'error') setState((s) => ({ ...s, offline: true }))
      }),
    [client],
  )
  return state
}

/** Re-renders every `ms` so relative times ("3 giây trước") stay current. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(t)
  }, [ms])
  return now
}
