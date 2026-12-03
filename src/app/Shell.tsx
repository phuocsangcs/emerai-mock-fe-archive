import { useMatches } from 'react-router'
import { useAuth } from '@/features/auth/useAuth'
import { CREW_ROLES, roleLabel } from '@/features/auth/roles'
import { currentSlot } from '@/shared/lib/time'
import { DesktopLayout } from '@/shared/layouts/DesktopLayout'
import { MobileLayout } from '@/shared/layouts/MobileLayout'
import { navigation } from './navigation'

export type RouteHandle = { title?: string }

// Picks the layout and menu of the signed-in role. Rendered inside RequireAuth.
export function Shell() {
  const { user, logout } = useAuth()
  const matches = useMatches()
  if (!user) return null
  const pageTitle = [...matches].reverse().map((m) => (m.handle as RouteHandle | undefined)?.title).find(Boolean) ?? ''
  const title = user.role === 'HOSPITAL' ? `Bệnh viện · ${user.unitName}` : user.role === 'STATION' ? user.unitName : pageTitle
  const subtitle =
    user.role === 'DISPATCHER'
      ? `${user.position || roleLabel[user.role]} · Ca ${currentSlot()}`
      : user.role === 'STATION'
        ? `Nhân viên ${user.unitName.replace('Trạm vệ tinh ', 'trạm ')}`
        : user.position || roleLabel[user.role]
  const Layout = CREW_ROLES.includes(user.role) ? MobileLayout : DesktopLayout
  return <Layout items={navigation[user.role]} user={{ name: user.name, roleLabel: roleLabel[user.role], unit: user.unitName, subtitle }} onLogout={() => void logout()} title={title} />
}
