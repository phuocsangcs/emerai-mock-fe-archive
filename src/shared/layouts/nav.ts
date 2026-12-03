import { useLocation } from 'react-router'

/** `icon` is a Material Symbols name, as in the Figma navigation rail. */
export type NavItem = { label: string; path: string; icon: string }

export type ShellUser = { name: string; roleLabel: string; unit: string; subtitle: string }

export type LayoutProps = { items: NavItem[]; user: ShellUser; onLogout: () => void; title: string }

// The active item is the one with the longest path that prefixes the current URL,
// so /dispatch/incidents/new highlights "Tiếp nhận" rather than "Sự cố" or "Điều phối".
export function useActivePath(items: NavItem[]) {
  const { pathname } = useLocation()
  const matches = items.filter((item) => pathname === item.path || pathname.startsWith(item.path + '/'))
  return matches.sort((a, b) => b.path.length - a.path.length)[0]?.path
}
