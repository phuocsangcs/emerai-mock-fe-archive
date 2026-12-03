import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, CircularProgress } from '@mui/material'
import { maskPhone } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useCenterStaff } from '../api'

const PSTATUS = { ON_SHIFT: { label: 'Đang trong ca', tone: 'success' }, OFF_SHIFT: { label: 'Nghỉ ca', tone: 'neutral' }, LEAVE: { label: 'Nghỉ phép', tone: 'caution' }, INCOMPLETE: { label: 'Chờ bổ sung', tone: 'warning' } } as const
const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000)

/** AD-05: dispatch-centre staff managed by the IT administrator. */
export function DispatchStaffPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useCenterStaff()
  const [q, setQ] = useState('')
  const rows = useMemo(() => data.filter((a) => a.status !== 'DISABLED' && (!q || [a.name, a.phone].some((s) => s.toLowerCase().includes(q.toLowerCase())))), [data, q])
  const leads = rows.filter((a) => a.position === 'Trưởng ca').length
  return (
    <>
      <PageHeader
        title="Nhân sự trung tâm điều phối"
        subtitle={`${rows.length} người · ${leads} trưởng ca · ${rows.length - leads} điều phối viên · tài khoản và hồ sơ do Quản trị viên quản lý`}
        actions={
          <>
            <SearchField value={q} onChange={setQ} placeholder="Tìm tên, SĐT…" />
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => navigate('/admin/users')}>
              Thêm nhân sự
            </Button>
          </>
        }
      />
      {rows
        .filter((a) => a.certificate && daysLeft(a.certificate.expiresAt) <= 30)
        .map((a) => (
          <Notice key={a.id} tone="caution" sx={{ mb: 1.5 }} action={<Button size="small" onClick={() => navigate(`/admin/users/${a.id}`)}>Gia hạn</Button>}>
            Chứng nhận điều phối cấp cứu 115 của {a.name} hết hạn sau {daysLeft(a.certificate!.expiresAt)} ngày ({new Date(a.certificate!.expiresAt).toLocaleDateString('vi-VN')}).
          </Notice>
        ))}
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(a) => a.id}
          onRowClick={(a) => navigate(`/admin/users/${a.id}`)}
          columns={[
            { key: 'n', header: 'Họ tên', strong: true, render: (a) => a.name },
            { key: 'r', header: 'Vai trò', render: (a) => a.position, width: 140 },
            { key: 'c', header: 'Chứng nhận', render: (a) => (a.certificate ? `${a.certificate.name} · hết hạn ${daysLeft(a.certificate.expiresAt) <= 30 ? new Date(a.certificate.expiresAt).toLocaleDateString('vi-VN') : a.certificate.expiresAt.slice(5, 7) + '/' + a.certificate.expiresAt.slice(0, 4)}` : '—') },
            { key: 'p', header: 'SĐT', render: (a) => maskPhone(a.phone), width: 130 },
            { key: 's', header: 'Trạng thái', render: (a) => <StatusChip label={PSTATUS[a.personnelStatus].label} tone={PSTATUS[a.personnelStatus].tone} />, width: 140 },
            { key: 'a', header: 'Thao tác', render: (a) => <Button size="small" onClick={(e) => (e.stopPropagation(), navigate(`/admin/users/${a.id}`))}>Mở hồ sơ</Button>, width: 110 },
          ]}
        />
      )}
    </>
  )
}
