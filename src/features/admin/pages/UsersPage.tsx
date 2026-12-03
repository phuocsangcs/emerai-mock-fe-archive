import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { roleCode, roleLabel, type Role } from '@/features/auth/roles'
import { useApi } from '@/shared/api/hooks'
import type { Hospital, Station } from '@/shared/api/types'
import type { AccountView } from '@/shared/api/views'
import { dateOf, timeOf } from '@/shared/lib/format'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Icon } from '@/shared/ui/Icon'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatCard } from '@/shared/ui/StatCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { useToast } from '@/shared/ui/toast'
import { useCreateUser, useUsers } from '../api'
import { AccountMenu } from '../components/AccountActions'

export const ACCOUNT_STATUS = { ACTIVE: { label: 'Hoạt động', tone: 'success' }, LOCKED: { label: 'Bị khoá', tone: 'error' }, DISABLED: { label: 'Vô hiệu', tone: 'neutral' } } as const
const ROLE_TONE: Record<Role, 'info' | 'tertiary' | 'ai' | 'caution' | 'neutral' | 'success'> = { DISPATCHER: 'info', DOCTOR: 'tertiary', NURSE: 'tertiary', DRIVER: 'info', HOSPITAL: 'ai', STATION: 'caution', ADMIN: 'neutral' }

export const lastLogin = (a: AccountView) => {
  if (!a.lastLoginAt) return 'Chưa đăng nhập'
  const today = dateOf(new Date().toISOString())
  const y = dateOf(new Date(Date.now() - 86_400_000).toISOString())
  const d = dateOf(a.lastLoginAt)
  return d === today ? `Hôm nay ${timeOf(a.lastLoginAt)}` : d === y ? `Hôm qua ${timeOf(a.lastLoginAt)}` : d
}

type F = 'all' | 'DISPATCHER' | 'CREW' | 'HOSPITAL' | 'STATION' | 'LOCKED'

function CreateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [v, setV] = useState({ name: '', username: '', role: 'DISPATCHER' as Role, unitId: '', phone: '', position: '' })
  const stations = useApi<Station[]>(['a-stations'], '/admin/stations')
  const hospitals = useApi<Hospital[]>(['a-hospitals'], '/admin/hospitals')
  const create = useCreateUser()
  const unitType = v.role === 'HOSPITAL' ? 'HOSPITAL' : ['DISPATCHER', 'ADMIN'].includes(v.role) ? 'CENTER' : 'STATION'
  const done = create.data
  const close = () => {
    create.reset()
    setV({ name: '', username: '', role: 'DISPATCHER', unitId: '', phone: '', position: '' })
    onClose()
  }
  return (
    <AppDialog open={open} onClose={close} icon="person_add" title="Tạo tài khoản" confirmLabel={done ? undefined : 'Tạo tài khoản'} cancelLabel={done ? 'Đóng' : 'Huỷ'} busy={create.isPending} confirmDisabled={!v.name || !v.username || (unitType !== 'CENTER' && !v.unitId)} onConfirm={() => create.mutate({ ...v, unitId: v.unitId || undefined })} width={440}>
      {done ? (
        <Alert severity="success">
          Đã tạo <b>{done.username}</b>. Mật khẩu tạm: <b style={{ fontFamily: 'monospace' }}>{done.tempPassword}</b> (buộc đổi ở lần đăng nhập đầu).
        </Alert>
      ) : (
        <>
          <TextField label="Họ tên" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <TextField label="Tên đăng nhập" value={v.username} onChange={(e) => setV({ ...v, username: e.target.value.toLowerCase() })} helperText="Chữ thường, số và dấu chấm, vd. dieuphoi.lan" />
          <TextField select label="Vai trò" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as Role, unitId: '' })}>
            {(Object.keys(roleLabel) as Role[]).map((r) => (
              <MenuItem key={r} value={r}>
                {roleLabel[r]}
              </MenuItem>
            ))}
          </TextField>
          {unitType !== 'CENTER' && (
            <TextField select label={unitType === 'HOSPITAL' ? 'Bệnh viện' : 'Trạm'} value={v.unitId} onChange={(e) => setV({ ...v, unitId: e.target.value })}>
              {(unitType === 'HOSPITAL' ? hospitals.data : stations.data)?.map((u) => (
                <MenuItem key={u.id} value={u.id}>
                  {u.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField label="Vị trí / chức danh" value={v.position} onChange={(e) => setV({ ...v, position: e.target.value })} />
          <TextField label="Số điện thoại" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        </>
      )}
    </AppDialog>
  )
}

/** AD-01: all accounts with role, unit, lock state; create, unlock, reset, change role, disable. */
export function UsersPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { data = [], isLoading } = useUsers()
  const [f, setF] = useState<F>('all')
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const rows = useMemo(
    () =>
      data
        .filter((a) => f === 'all' || (f === 'CREW' ? ['DOCTOR', 'NURSE', 'DRIVER'].includes(a.role) : f === 'LOCKED' ? a.status === 'LOCKED' : a.role === f))
        .filter((a) => !q || [a.name, a.username].some((s) => s.toLowerCase().includes(q.toLowerCase()))),
    [data, f, q],
  )
  const today = dateOf(new Date().toISOString())
  const exportCsv = () => {
    const csv = ['Họ tên,Tên đăng nhập,Vai trò,Đơn vị,Trạng thái,Đăng nhập gần nhất', ...rows.map((a) => [a.name, a.username, roleCode[a.role], a.unitName, ACCOUNT_STATUS[a.status].label, lastLogin(a)].join(','))].join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    Object.assign(document.createElement('a'), { href: url, download: 'tai-khoan.csv' }).click()
    URL.revokeObjectURL(url)
    toast(`Đã xuất ${rows.length} tài khoản`)
  }
  return (
    <>
      <PageHeader
        title="Tài khoản người dùng"
        subtitle="Tạo, phân quyền, khoá/mở khoá và đặt lại tài khoản (FR 7.1, 7.2)"
        actions={
          <>
            <Button variant="outlined" startIcon={<Icon name="download" size={18} />} onClick={exportCsv}>
              Xuất danh sách
            </Button>
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => setCreating(true)}>
              Tạo tài khoản
            </Button>
          </>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5, mb: 2 }}>
        <StatCard width="auto" label="Tổng tài khoản" value={data.length} hint="7 vai trò" />
        <StatCard width="auto" label="Đang hoạt động" value={data.filter((a) => a.status === 'ACTIVE').length} hint={`${data.filter((a) => a.lastLoginAt && dateOf(a.lastLoginAt) === today).length} đăng nhập hôm nay`} />
        <StatCard width="auto" label="Bị khoá" value={data.filter((a) => a.status === 'LOCKED').length} hint="do nhập sai mật khẩu" tone={data.some((a) => a.status === 'LOCKED') ? 'error' : undefined} />
        <StatCard width="auto" label="Vô hiệu hoá" value={data.filter((a) => a.status === 'DISABLED').length} hint="nghỉ việc / chuyển đơn vị" />
      </Box>
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, alignItems: 'center' }}>
        <SearchField value={q} onChange={setQ} placeholder="Tìm tên, tên đăng nhập…" width={240} />
        <FilterChips
          value={f}
          onChange={setF}
          options={[
            { key: 'all', label: 'Tất cả vai trò' },
            { key: 'DISPATCHER', label: 'Điều phối viên' },
            { key: 'CREW', label: 'Kíp xe' },
            { key: 'HOSPITAL', label: 'Bệnh viện' },
            { key: 'STATION', label: 'Trạm' },
            { key: 'LOCKED', label: 'Bị khoá', count: data.filter((a) => a.status === 'LOCKED').length },
          ]}
        />
      </Stack>
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(a) => a.id}
          onRowClick={(a) => navigate(`/admin/users/${a.id}`)}
          columns={[
            {
              key: 'n',
              header: 'Người dùng',
              render: (a) => (
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <UserAvatar name={a.name} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      {a.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {a.username}
                    </Typography>
                  </Box>
                </Stack>
              ),
            },
            { key: 'r', header: 'Vai trò', render: (a) => <StatusChip label={roleCode[a.role]} tone={ROLE_TONE[a.role]} />, width: 170 },
            { key: 'u', header: 'Đơn vị', render: (a) => a.unitName },
            { key: 's', header: 'Trạng thái', render: (a) => <StatusChip label={ACCOUNT_STATUS[a.status].label} tone={ACCOUNT_STATUS[a.status].tone} icon={a.status === 'LOCKED' ? 'lock' : undefined} />, width: 120 },
            { key: 'l', header: 'Đăng nhập gần nhất', render: (a) => <Typography variant="caption" sx={{ color: a.status === 'LOCKED' ? 'error.main' : 'text.secondary' }}>{lastLogin(a)}{a.failedAttempts ? ` · ${a.failedAttempts} lần sai` : ''}</Typography>, width: 190 },
            { key: 'a', header: '', render: (a) => <AccountMenu user={a} />, width: 56 },
          ]}
        />
      )}
      <CreateDialog open={creating} onClose={() => setCreating(false)} />
    </>
  )
}
