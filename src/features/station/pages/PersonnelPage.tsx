import { useMemo, useState } from 'react'
import { Button, CircularProgress, TextField } from '@mui/material'
import type { PersonnelView } from '@/shared/api/views'
import { maskPhone } from '@/shared/lib/format'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { usePersonnel, useUpdatePersonnel } from '../api'

export const ROLE_LABEL = { DOCTOR: 'Bác sĩ', NURSE: 'Điều dưỡng', DRIVER: 'Lái xe' } as Record<string, string>
export const PSTATUS = { ON_SHIFT: { label: 'Đang trong ca', tone: 'success' }, OFF_SHIFT: { label: 'Nghỉ ca', tone: 'neutral' }, LEAVE: { label: 'Nghỉ phép', tone: 'caution' }, INCOMPLETE: { label: 'Chờ bổ sung hồ sơ', tone: 'warning' } } as const
const monthYear = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`
const daysLeft = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000)

export const certText = (p: Pick<PersonnelView, 'certificate'>) => {
  if (!p.certificate) return 'Chưa bổ sung'
  const d = daysLeft(p.certificate.expiresAt)
  return `${p.certificate.name} · hết hạn ${d <= 30 ? new Date(p.certificate.expiresAt).toLocaleDateString('vi-VN') : monthYear(p.certificate.expiresAt)}`
}

/** ST-02: station personnel (accounts by IT admin, professional profile by the station). */
export function PersonnelPage() {
  const { data = [], isLoading } = usePersonnel()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<PersonnelView | null>(null)
  const [cert, setCert] = useState({ name: '', expiresAt: '' })
  const update = useUpdatePersonnel(() => setEdit(null))
  const rows = useMemo(() => data.filter((p) => !q || [p.name, p.phone].some((s) => s.toLowerCase().includes(q.toLowerCase()))), [data, q])
  const expiring = data.filter((p) => p.certificate && daysLeft(p.certificate.expiresAt) <= 30)
  const open = (p: PersonnelView) => {
    setEdit(p)
    setCert({ name: p.certificate?.name ?? (p.role === 'DRIVER' ? 'Bằng lái hạng D' : 'ACLS'), expiresAt: p.certificate?.expiresAt.slice(0, 10) ?? '' })
  }
  return (
    <>
      <PageHeader title="Nhân sự trạm" subtitle={`${data.length} người · tài khoản do Quản trị viên CNTT cấp, trạm bổ sung hồ sơ chuyên môn`} actions={<SearchField value={q} onChange={setQ} placeholder="Tìm tên, SĐT…" />} />
      {expiring.map((p) => (
        <Notice key={p.id} tone="caution" sx={{ mb: 1.5 }} action={<Button size="small" onClick={() => open(p)}>Gia hạn</Button>}>
          Chứng chỉ {p.certificate!.name} của {p.displayName} hết hạn sau {daysLeft(p.certificate!.expiresAt)} ngày ({new Date(p.certificate!.expiresAt).toLocaleDateString('vi-VN')}).
        </Notice>
      ))}
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(p) => p.id}
          columns={[
            { key: 'n', header: 'Họ tên', strong: true, render: (p) => p.name },
            { key: 'r', header: 'Vai trò', render: (p) => ROLE_LABEL[p.role], width: 110 },
            { key: 'c', header: 'Chứng chỉ', render: (p) => certText(p) },
            { key: 'k', header: 'Kíp', render: (p) => p.crewName ?? '—', width: 80 },
            { key: 'p', header: 'SĐT', render: (p) => maskPhone(p.phone), width: 120 },
            { key: 's', header: 'Trạng thái', render: (p) => (p.status === 'LOCKED' ? <StatusChip label="Tài khoản bị khoá" tone="error" /> : <StatusChip label={PSTATUS[p.personnelStatus].label} tone={PSTATUS[p.personnelStatus].tone} />), width: 160 },
            { key: 'a', header: 'Thao tác', render: (p) => <Button size="small" onClick={() => open(p)}>Sửa hồ sơ</Button>, width: 100 },
          ]}
        />
      )}
      <AppDialog open={!!edit} onClose={() => setEdit(null)} icon="badge" title={`Hồ sơ chuyên môn · ${edit?.displayName ?? ''}`} description="Tài khoản và vai trò do Quản trị viên CNTT quản lý. Trạm cập nhật chứng chỉ hành nghề, bằng lái và hạn." confirmLabel="Lưu hồ sơ" busy={update.isPending} confirmDisabled={!cert.name || !cert.expiresAt} onConfirm={() => edit && update.mutate({ id: edit.id, certificate: { name: cert.name, expiresAt: new Date(cert.expiresAt + 'T12:00:00Z').toISOString() } })}>
        <TextField label="Chứng chỉ / bằng lái" value={cert.name} onChange={(e) => setCert({ ...cert, name: e.target.value })} />
        <TextField label="Hết hạn" type="date" value={cert.expiresAt} onChange={(e) => setCert({ ...cert, expiresAt: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
      </AppDialog>
    </>
  )
}
