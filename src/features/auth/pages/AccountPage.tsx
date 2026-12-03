import { useState } from 'react'
import { Box, Button, Paper, Stack, TextField, Typography } from '@mui/material'
import { api, useAction, useApi } from '@/shared/api/hooks'
import type { LoginSession } from '@/shared/api/types'
import { ago, dateTimeOf, maskEmail } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { InfoRows } from '@/shared/ui/InfoGrid'
import { PageHeader } from '@/shared/ui/PageHeader'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { CREW_ROLES, roleCode, roleLabel } from '../roles'
import { useAuth } from '../useAuth'

const RULES: [string, (p: string, cur: string) => boolean][] = [
  ['≥ 12 ký tự', (p) => p.length >= 12],
  ['Chữ hoa + chữ thường', (p) => /[a-z]/.test(p) && /[A-Z]/.test(p)],
  ['Có chữ số', (p) => /\d/.test(p)],
  ['Khác mật khẩu cũ', (p, cur) => !!p && p !== cur],
]

/** S-01: own profile, password change and active sessions. */
export function AccountPage() {
  const { user } = useAuth()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const sessions = useApi<LoginSession[]>(['sessions'], '/auth/sessions')
  const change = useAction(() => api.post('/auth/password', { current: cur, next }), {
    invalidate: [['sessions']],
    success: 'Đã cập nhật mật khẩu. Các phiên trên thiết bị khác đã bị đăng xuất.',
    onSuccess: () => {
      setCur('')
      setNext('')
      setAgain('')
    },
  })
  const logoutOthers = useAction(() => api.post('/auth/sessions/logout-others'), { invalidate: [['sessions']], success: 'Đã đăng xuất các phiên khác' })
  if (!user) return null
  const passed = RULES.filter(([, f]) => f(next, cur)).length
  const strength = ['Rất yếu', 'Yếu', 'Trung bình', 'Tốt', 'Mạnh'][passed]
  const mismatch = !!again && again !== next
  const mobile = CREW_ROLES.includes(user.role)
  return (
    <Box sx={{ p: mobile ? 2 : 0 }}>
      <PageHeader title="Tài khoản của tôi" subtitle="Thông tin cá nhân, bảo mật và phiên đăng nhập" back={mobile ? true : undefined} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '320px minmax(0, 1fr)' }, gap: 2, alignItems: 'start' }}>
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
            <UserAvatar name={user.name} size={48} />
            <Box>
              <Typography variant="h6">{user.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {roleLabel[user.role]}
              </Typography>
            </Box>
          </Stack>
          <InfoRows
            items={[
              { label: 'Tên đăng nhập', value: user.username },
              { label: 'Email', value: maskEmail(user.email) },
              { label: 'Đơn vị', value: user.unitName },
              { label: 'Vai trò', value: roleCode[user.role] },
              { label: 'Đăng nhập gần nhất', value: dateTimeOf(user.lastLoginAt) },
            ]}
          />
        </Paper>
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'primary.main' }}>
            <Icon name="key" />
            <Typography variant="h6" sx={{ color: 'text.primary' }}>
              Đổi mật khẩu
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 2 }}>
            Mật khẩu mới phải khác 3 mật khẩu gần nhất. Sau khi đổi, các phiên trên thiết bị khác sẽ bị đăng xuất.
          </Typography>
          <Stack spacing={1.5}>
            <TextField label="Mật khẩu hiện tại" type="password" value={cur} onChange={(e) => setCur(e.target.value)} size="medium" autoComplete="current-password" />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
              <TextField label="Mật khẩu mới" type="password" value={next} onChange={(e) => setNext(e.target.value)} size="medium" autoComplete="new-password" />
              <TextField label="Nhập lại mật khẩu mới" type="password" value={again} onChange={(e) => setAgain(e.target.value)} size="medium" error={mismatch} helperText={mismatch ? 'Chưa khớp mật khẩu mới' : ' '} autoComplete="new-password" />
            </Box>
          </Stack>
          <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
            {[0, 1, 2, 3].map((i) => (
              <Box key={i} sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: i < passed ? (passed >= 3 ? 'success.main' : 'warning.main') : 'surface.highest' }} />
            ))}
          </Stack>
          {next && (
            <Typography variant="caption" sx={{ color: passed >= 3 ? 'success.main' : 'warning.main', mt: 0.5, display: 'block' }}>
              Độ mạnh: {strength}
            </Typography>
          )}
          <Stack direction="row" sx={{ gap: 2, mt: 1, flexWrap: 'wrap' }}>
            {RULES.map(([label, f]) => {
              const ok = f(next, cur)
              return (
                <Stack key={label} direction="row" spacing={0.5} sx={{ alignItems: 'center', color: ok ? 'success.main' : 'text.secondary' }}>
                  <Icon name={ok ? 'check_circle' : 'pending'} size={16} />
                  <Typography variant="caption">{label}</Typography>
                </Stack>
              )
            })}
          </Stack>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 2 }}>
            <Button
              variant="outlined"
              onClick={() => {
                setCur('')
                setNext('')
                setAgain('')
              }}
            >
              Huỷ
            </Button>
            <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={passed < 4 || mismatch || !again || !cur || change.isPending} onClick={() => change.mutate()}>
              Cập nhật mật khẩu
            </Button>
          </Stack>
          <Box sx={{ mt: 3, p: 1.5, borderRadius: 1, bgcolor: 'surface.low' }}>
            <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ flex: 1, fontWeight: 500 }}>
                Phiên đăng nhập đang hoạt động
              </Typography>
              <Button size="small" startIcon={<Icon name="logout" size={16} />} onClick={() => logoutOthers.mutate()} disabled={(sessions.data ?? []).filter((s) => s.active).length < 2}>
                Đăng xuất phiên khác
              </Button>
            </Stack>
            <Stack spacing={1.25}>
              {(sessions.data ?? [])
                .filter((s) => s.active)
                .map((s) => (
                  <Stack key={s.id} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <Icon name={s.device.includes('PWA') ? 'phone_in_talk' : 'dashboard'} size={18} color="#44474E" />
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="body2">{s.device}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {s.current ? 'Hiện tại' : ago(s.startedAt)} · {s.ip}
                      </Typography>
                    </Box>
                    {s.current && <Box sx={{ px: 1, py: 0.25, borderRadius: 1, bgcolor: 'container.secondary', fontSize: 12, display: 'flex', alignItems: 'center', gap: 0.5 }}><Icon name="check" size={14} />Thiết bị này</Box>}
                  </Stack>
                ))}
            </Stack>
          </Box>
        </Paper>
      </Box>
    </Box>
  )
}
