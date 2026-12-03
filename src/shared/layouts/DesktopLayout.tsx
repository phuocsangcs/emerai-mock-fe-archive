import { Box, ButtonBase, Typography } from '@mui/material'
import { Link, Outlet } from 'react-router'
import { Icon } from '@/shared/ui/Icon'
import { TopBar } from './TopBar'
import { useActivePath, type LayoutProps } from './nav'

function RailItem({ icon, label, active, ...rest }: { icon: string; label: string; active?: boolean } & Record<string, unknown>) {
  return (
    <ButtonBase {...rest} aria-current={active ? 'page' : undefined} sx={{ flexDirection: 'column', gap: 0.5, py: 0.5, width: 72, borderRadius: 1 }}>
      <Box
        sx={{
          width: 42,
          height: 28,
          borderRadius: 1,
          display: 'grid',
          placeItems: 'center',
          bgcolor: active ? 'container.secondary' : 'transparent',
          color: active ? 'container.onSecondary' : 'text.secondary',
          transition: 'background-color .15s',
        }}
      >
        <Icon name={icon} size={22} filled={active} />
      </Box>
      <Typography sx={{ fontSize: 11, fontWeight: active ? 600 : 500, color: active ? 'text.primary' : 'text.secondary', lineHeight: '14px' }}>{label}</Typography>
    </ButtonBase>
  )
}

/** Top bar + navigation rail + page area (dispatcher, hospital, station, admin). */
export function DesktopLayout({ items, user, onLogout, title }: LayoutProps) {
  const active = useActivePath(items)
  return (
    <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', minWidth: 1200 }}>
      <TopBar user={user} title={title} />
      <Box sx={{ flex: 1, display: 'flex', minHeight: 0 }}>
        <Box component="nav" aria-label="Điều hướng chính" sx={{ width: 80, py: 1.5, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.25, bgcolor: 'surface.low', flexShrink: 0 }}>
          {items.map((item) => (
            <RailItem key={item.path} component={Link} to={item.path} icon={item.icon} label={item.label} active={item.path === active} />
          ))}
          <Box sx={{ flex: 1 }} />
          <RailItem icon="logout" label="Đăng xuất" onClick={onLogout} />
        </Box>
        <Box component="main" sx={{ flex: 1, overflow: 'auto', px: 3, py: 2.5, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
