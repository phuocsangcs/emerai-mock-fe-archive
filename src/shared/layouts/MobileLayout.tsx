import { Box, ButtonBase, Typography } from '@mui/material'
import { Link, Outlet } from 'react-router'
import { Icon } from '@/shared/ui/Icon'
import { useActivePath, type LayoutProps } from './nav'

/** Crew PWA: each page draws its own header (MobileHeader); M3 bottom navigation below. */
export function MobileLayout({ items }: LayoutProps) {
  const active = useActivePath(items)
  return (
    <Box sx={{ height: '100dvh', display: 'flex', justifyContent: 'center', bgcolor: { xs: 'background.default', sm: 'surface.highest' } }}>
      <Box sx={{ width: '100%', maxWidth: 430, display: 'flex', flexDirection: 'column', bgcolor: 'background.default', boxShadow: { sm: 3 }, position: 'relative' }}>
        <Box component="main" sx={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <Outlet />
        </Box>
        <Box component="nav" aria-label="Điều hướng" sx={{ display: 'flex', bgcolor: 'surface.container', pt: 1.25, pb: 'calc(10px + env(safe-area-inset-bottom))', flexShrink: 0 }}>
          {items.map((item) => {
            const on = item.path === active
            return (
              <ButtonBase key={item.path} component={Link} to={item.path} aria-current={on ? 'page' : undefined} sx={{ flex: 1, flexDirection: 'column', gap: 0.5 }}>
                <Box sx={{ width: 56, height: 30, borderRadius: 1, display: 'grid', placeItems: 'center', bgcolor: on ? 'container.secondary' : 'transparent', color: on ? 'container.onSecondary' : 'text.secondary' }}>
                  <Icon name={item.icon} size={22} filled={on} />
                </Box>
                <Typography sx={{ fontSize: 12, fontWeight: on ? 600 : 500, color: on ? 'text.primary' : 'text.secondary' }}>{item.label}</Typography>
              </ButtonBase>
            )
          })}
        </Box>
      </Box>
    </Box>
  )
}
