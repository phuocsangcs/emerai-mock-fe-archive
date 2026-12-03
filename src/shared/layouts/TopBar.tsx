import { AppBar, Box, Stack, Toolbar, Typography } from '@mui/material'
import logo from '@/assets/emerai-logo.png'
import { ago } from '@/shared/lib/format'
import { useLastSync, useNow } from '@/shared/api/useLastSync'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { NotificationBell } from './NotificationBell'
import type { ShellUser } from './nav'

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <Box sx={{ width: size, height: size, borderRadius: '50%', bgcolor: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <Box component="img" src={logo} alt="" sx={{ width: size * 0.82, height: size * 0.82, objectFit: 'contain' }} />
    </Box>
  )
}

// The notification bell refreshes every 4 s on every screen, so a gap this long means data is late.
const LATE_MS = 20_000

/**
 * Connection state, shown loudly only when something is wrong: a quiet "Trực tuyến" while data
 * flows, an amber "Dữ liệu chậm N giây" when refreshes stop arriving, red when requests fail.
 */
function SyncChip() {
  const { at, offline } = useLastSync()
  const now = useNow()
  const late = !offline && now - at > LATE_MS
  const alert = offline || late
  return (
    <Stack
      direction="row"
      spacing={0.75}
      role="status"
      sx={{
        alignItems: 'center',
        px: alert ? 1.25 : 0.5,
        height: 26,
        borderRadius: 1,
        bgcolor: offline ? 'container.error' : late ? 'priority.p2.container' : 'transparent',
        color: offline ? 'error.main' : late ? 'priority.p2.main' : 'inherit',
        fontSize: 12,
        fontWeight: 500,
      }}
    >
      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: alert ? 'currentColor' : '#7FE08A' }} />
      <span>{offline ? 'Mất kết nối · đang thử lại' : late ? `Dữ liệu chậm ${ago(new Date(at).toISOString(), now).replace(' trước', '')}` : 'Trực tuyến'}</span>
    </Stack>
  )
}

export function TopBar({ user, title }: { user: ShellUser; title: string }) {
  return (
    <AppBar position="static" color="primary">
      <Toolbar sx={{ gap: 1.5, minHeight: { xs: 56 }, px: { xs: 1.5 } }}>
        <Logo />
        <Typography sx={{ fontSize: 20, fontWeight: 500 }}>EmerAI</Typography>
        <Typography sx={{ fontSize: 14, opacity: 0.92, pl: 1.5, ml: 0.5, borderLeft: 1, borderColor: 'rgba(255,255,255,.45)' }} noWrap>
          {title}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <SyncChip />
        <NotificationBell />
        <UserAvatar name={user.name} inverse />
        <Box sx={{ lineHeight: 1.2, minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 500 }} noWrap>
            {user.name}
          </Typography>
          <Typography sx={{ fontSize: 11, opacity: 0.85 }} noWrap component="div">
            {user.subtitle}
          </Typography>
        </Box>
      </Toolbar>
    </AppBar>
  )
}
