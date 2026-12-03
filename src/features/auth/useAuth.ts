import { createContext, useContext } from 'react'
import type { SessionUser } from '@/shared/api/types'

export type User = SessionUser

export type AuthContextValue = {
  user: User | null
  /** True while the stored session is being restored on page load. */
  restoring: boolean
  login: (username: string, password: string) => Promise<User>
  logout: (reason?: string) => Promise<void>
  /** Message shown on the login page after an automatic sign-out. */
  signOutReason: string | null
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
