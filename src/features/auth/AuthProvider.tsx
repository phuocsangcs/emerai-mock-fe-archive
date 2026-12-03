import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/http'
import { AuthContext, type User } from './useAuth'

// Signs in against the API (mock backend until Spring auth exists). The session ends after
// an hour without user activity.
const IDLE_MS = 60 * 60_000
const HINT_KEY = 'emerai.session'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [restoring, setRestoring] = useState(() => !!sessionStorage.getItem(HINT_KEY))
  const [signOutReason, setReason] = useState<string | null>(null)
  const lastActivity = useRef(Date.now())

  useEffect(() => {
    if (!restoring) return
    api
      .get<User>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setRestoring(false))
  }, [restoring])

  const logout = useCallback(
    async (reason?: string) => {
      await api.post('/auth/logout').catch(() => {})
      queryClient.clear()
      setReason(reason ?? null)
      setUser(null)
    },
    [queryClient],
  )

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.post<{ user: User }>('/auth/login', { username, password })
    lastActivity.current = Date.now()
    setReason(null)
    setUser(res.user)
    return res.user
  }, [])

  // Idle sign-out.
  useEffect(() => {
    if (!user) return
    const touch = () => (lastActivity.current = Date.now())
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }))
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current > IDLE_MS)
        void logout('Phiên làm việc đã kết thúc vì lâu không thao tác. Vui lòng đăng nhập lại.')
    }, 30_000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch))
      window.clearInterval(timer)
    }
  }, [user, logout])

  return (
    <AuthContext value={{ user, restoring, login, logout, signOutReason }}>{children}</AuthContext>
  )
}
