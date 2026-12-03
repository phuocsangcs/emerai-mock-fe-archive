import { useState, type ReactNode } from 'react'
import { Box, Divider, IconButton, ListItemIcon, Menu, MenuItem, Paper, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { useAuth } from '@/features/auth/useAuth'
import type { CrewMemberView } from '@/shared/api/views'
import { NotificationBell } from '@/shared/layouts/NotificationBell'
import { Icon } from '@/shared/ui/Icon'
import { initials } from '@/shared/lib/format'
import { useToast } from '@/shared/ui/toast'
import { STAGES } from '../api'

/** Overflow menu of the crew header: schedule, account, sign out. */
export function CrewMenu({ bell }: { bell?: boolean }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const navigate = useNavigate()
  const { logout } = useAuth()
  const go = (to: string) => {
    setAnchor(null)
    navigate(to)
  }
  return (
    <>
      {bell && <NotificationBell color="default" />}
      <IconButton aria-label="Thêm" onClick={(e) => setAnchor(e.currentTarget)}>
        <Icon name="more_vert" size={24} />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => go('/crew/schedule')}>
          <ListItemIcon>
            <Icon name="calendar_month" />
          </ListItemIcon>
          Lịch trực
        </MenuItem>
        <MenuItem onClick={() => go('/account/password')}>
          <ListItemIcon>
            <Icon name="person" />
          </ListItemIcon>
          Tài khoản
        </MenuItem>
        <Divider />
        <MenuItem onClick={() => void logout()}>
          <ListItemIcon>
            <Icon name="logout" />
          </ListItemIcon>
          Đăng xuất
        </MenuItem>
      </Menu>
    </>
  )
}

export function CallDispatcherButton() {
  const toast = useToast()
  return (
    <IconButton aria-label="Gọi ĐPV" onClick={() => toast('Đang gọi Điều phối viên · bàn ĐP 3 (giả lập)', 'info')}>
      <Icon name="call" size={22} />
    </IconButton>
  )
}

type ChipState = 'accepted' | 'pending' | 'declined'
const CHIP: Record<ChipState, { bg: string; fg: string; icon: string; label: string }> = {
  accepted: { bg: 'status.available.container', fg: 'status.available.main', icon: 'check_circle', label: 'đã xác nhận' },
  pending: { bg: 'priority.p3.container', fg: 'priority.p3.main', icon: 'hourglass_top', label: 'chưa xác nhận' },
  // Not produced yet: a member declining the order.
  declined: { bg: 'container.error', fg: 'error.main', icon: 'cancel', label: 'từ chối' },
}

/**
 * Crew chips "TM BS. Minh". Without `accepted`: green when the member has clocked in (home screen).
 * With `accepted` (ids of members who confirmed the order): green for those, yellow for the rest.
 */
export function MemberChips({ members, accepted, declined = [] }: { members: CrewMemberView[]; accepted?: string[]; declined?: string[] }) {
  return (
    <Paper sx={{ p: 1.25, display: 'flex', gap: 1 }}>
      {members.map((m) => {
        const state: ChipState | null = !accepted ? null : declined.includes(m.id) ? 'declined' : accepted.includes(m.id) ? 'accepted' : 'pending'
        const c = state ? CHIP[state] : null
        return (
          <Stack
            key={m.id}
            direction="row"
            spacing={0.75}
            aria-label={c ? `${m.displayName}: ${c.label}` : undefined}
            sx={{ flex: 1, alignItems: 'center', px: 1, py: 0.75, borderRadius: 1, bgcolor: c ? c.bg : m.clockedInAt ? 'status.available.container' : 'surface.high', minWidth: 0, transition: 'background-color .3s' }}
          >
            {/* The circle shows the confirmation state when there is one, the initials otherwise. */}
            <Box sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: c ? '#fff' : 'container.primary', color: c?.fg, fontSize: 11, fontWeight: 600, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              {c ? <Icon name={c.icon} size={18} filled /> : initials(m.name)}
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 500, flex: 1, minWidth: 0 }} noWrap>
              {m.short}
            </Typography>
          </Stack>
        )
      })}
    </Paper>
  )
}

/** Five-step mission progress: Nhận lệnh → Đang đến → Hiện trường → Chuyển viện → Bàn giao. */
export function MissionStepper({ stage }: { stage: number }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.5 }}>
      {STAGES.map((s, i) => (
        <Box key={s}>
          <Box sx={{ height: 4, borderRadius: 2, bgcolor: i < stage ? 'success.main' : i === stage ? 'primary.main' : 'surface.highest' }} />
          <Typography sx={{ fontSize: 10.5, mt: 0.5, textAlign: 'center', fontWeight: i <= stage ? 500 : 400, color: i <= stage ? 'text.primary' : 'text.secondary' }}>{s}</Typography>
        </Box>
      ))}
    </Box>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography sx={{ fontSize: 15, mt: 0.25 }} component="div">
        {children}
      </Typography>
    </Box>
  )
}

export function EmptyMission() {
  const navigate = useNavigate()
  return (
    <Stack spacing={1.5} sx={{ m: 'auto', p: 4, alignItems: 'center', textAlign: 'center', color: 'text.secondary' }}>
      <Icon name="task_alt" size={44} />
      <Typography variant="subtitle1" color="text.primary">
        Chưa có nhiệm vụ
      </Typography>
      <Typography variant="body2">Khi có lệnh điều động mới, màn hình nhận lệnh sẽ tự mở.</Typography>
      <Box component="button" onClick={() => navigate('/crew')} sx={{ border: 0, bgcolor: 'transparent', color: 'primary.main', fontWeight: 500, cursor: 'pointer', fontSize: 14 }}>
        Về trang chủ
      </Box>
    </Stack>
  )
}
