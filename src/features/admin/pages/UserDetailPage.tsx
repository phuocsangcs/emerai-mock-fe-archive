import { useState } from 'react'
import { useParams } from 'react-router'
import { Box, Button, CircularProgress, Stack } from '@mui/material'
import { roleCode, roleLabel } from '@/features/auth/roles'
import { dateOf, maskPhone, timeOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { useAccountAction, useUser } from '../api'
import { AccountMenu, ResetPasswordDialog } from '../components/AccountActions'
import { ACCOUNT_STATUS, lastLogin } from './UsersPage'

/** AD-04 (+ AD-04b): one account, its staff profile, sessions and recent activity. */
export function UserDetailPage() {
  const { userId } = useParams()
  const { data: u } = useUser(userId)
  const act = useAccountAction()
  const [reset, setReset] = useState(false)
  if (!u) return <CircularProgress />
  const today = dateOf(new Date().toISOString())
  const when = (iso: string) => (dateOf(iso) === today ? `Hôm nay ${timeOf(iso)}` : `${dateOf(iso).slice(0, 5)} ${timeOf(iso)}`)
  return (
    <>
      <PageHeader
        back="/admin/users"
        badges={<UserAvatar name={u.name} size={40} />}
        title={
          <Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
            <span>{u.name}</span>
            <StatusChip label={roleLabel[u.role]} tone="info" />
            <StatusChip label={ACCOUNT_STATUS[u.status].label} tone={ACCOUNT_STATUS[u.status].tone} />
          </Stack>
        }
        subtitle={`${u.username} · ${u.unitName} · tạo ${dateOf(u.createdAt)} bởi ${u.createdBy}`}
        actions={
          <>
            <Button variant="outlined" startIcon={<Icon name="key" size={18} />} onClick={() => setReset(true)}>
              Đặt lại mật khẩu
            </Button>
            {u.status === 'LOCKED' ? (
              <Button variant="contained" startIcon={<Icon name="lock_open" size={18} />} onClick={() => act.mutate({ id: u.id, action: 'unlock' })}>
                Mở khoá tài khoản
              </Button>
            ) : (
              <Button variant="contained" color="error" startIcon={<Icon name="lock" size={18} />} disabled={u.status !== 'ACTIVE'} onClick={() => act.mutate({ id: u.id, action: 'lock' })}>
                Khoá tài khoản
              </Button>
            )}
            <AccountMenu user={u} />
          </>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <SectionCard title="Tài khoản">
            <InfoGrid
              items={[
                { label: 'Tên đăng nhập', value: u.username },
                { label: 'Đơn vị', value: u.unitName },
                { label: 'Đăng nhập sai liên tiếp', value: `${u.failedAttempts} / 5` },
                { label: 'Vai trò', value: `${roleLabel[u.role]} (${roleCode[u.role]})` },
                { label: 'Đăng nhập gần nhất', value: lastLogin(u) },
                { label: 'Hết phiên khi không thao tác', value: '60 phút' },
              ]}
            />
          </SectionCard>
          <SectionCard title="Hồ sơ nhân sự">
            <InfoGrid
              items={[
                { label: 'Họ tên', value: u.name },
                { label: 'Vị trí', value: u.position || '—' },
                { label: 'Ca trực sắp tới', value: u.shiftSummary },
                { label: 'Số điện thoại', value: maskPhone(u.phone) },
                { label: 'Chứng nhận', value: u.certificate ? `${u.certificate.name} · hết hạn ${u.certificate.expiresAt.slice(5, 7)}/${u.certificate.expiresAt.slice(0, 4)}` : '—' },
                { label: 'Người cập nhật', value: u.updatedBy },
              ]}
            />
            <Notice sx={{ mt: 2 }}>Hồ sơ nhân sự trung tâm điều phối do Quản trị viên cập nhật; hồ sơ nhân sự trạm do nhân viên trạm bổ sung.</Notice>
          </SectionCard>
        </Stack>
        <Stack spacing={2}>
          <SectionCard title="Phiên đăng nhập">
            <DataTable
              bare
              rows={u.sessions}
              rowKey={(s) => s.device + s.startedAt}
              empty="Chưa có phiên nào."
              columns={[
                { key: 'd', header: 'Thiết bị', render: (s) => s.device },
                { key: 'b', header: 'Bắt đầu', render: (s) => when(s.startedAt), width: 120 },
                { key: 's', header: '', render: (s) => <StatusChip label={s.active ? 'Đang hoạt động' : 'Đã đăng xuất'} tone={s.active ? 'success' : 'neutral'} />, width: 130 },
              ]}
            />
          </SectionCard>
          <SectionCard title="Nhật ký gần đây">
            <DataTable
              bare
              rows={u.recent}
              rowKey={(r) => r.at + r.action}
              empty="Chưa có thao tác nào."
              columns={[
                { key: 't', header: 'Thời gian', render: (r) => (dateOf(r.at) === today ? timeOf(r.at) : dateOf(r.at).slice(0, 5)), width: 80 },
                { key: 'a', header: 'Hành động', render: (r) => `${r.action}${r.target ? ' · ' + r.target : ''}` },
              ]}
            />
          </SectionCard>
        </Stack>
      </Box>
      {reset && <ResetPasswordDialog user={u} onClose={() => setReset(false)} />}
    </>
  )
}
