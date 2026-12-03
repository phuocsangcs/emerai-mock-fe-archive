import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, CircularProgress, TextField } from '@mui/material'
import { dateOf } from '@/shared/lib/format'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useSaveStation, useStations } from '../api'

/** AD-07: satellite stations (catalogue and station staff accounts managed by the admin). */
export function StationsPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useStations()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [v, setV] = useState({ name: '', address: '', phone: '', coverage: '' })
  const save = useSaveStation(() => setAdding(false))
  const rows = data.filter((s) => !q || [s.name, s.address].some((x) => x.toLowerCase().includes(q.toLowerCase())))
  return (
    <>
      <PageHeader
        title="Trạm vệ tinh"
        subtitle={`${data.length} trạm · ${data.reduce((a, s) => a + s.ambulances, 0)} xe · danh mục trạm và tài khoản nhân viên trạm do Quản trị viên quản lý`}
        actions={
          <>
            <SearchField value={q} onChange={setQ} placeholder="Tìm trạm, địa chỉ…" />
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => setAdding(true)}>
              Thêm trạm
            </Button>
          </>
        }
      />
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(s) => s.id}
          onRowClick={(s) => navigate(`/admin/stations/${s.id}`)}
          columns={[
            { key: 'n', header: 'Trạm', strong: true, render: (s) => s.name },
            { key: 'a', header: 'Địa chỉ', render: (s) => s.address },
            { key: 'x', header: 'Số xe', render: (s) => s.ambulances, width: 70 },
            { key: 'p', header: 'Nhân sự', render: (s) => s.personnel, width: 80 },
            { key: 'st', header: 'Nhân viên trạm', render: (s) => s.staffName ?? <StatusChip label="Chưa gán tài khoản" tone="caution" /> },
            { key: 's', header: 'Trạng thái', render: (s) => <StatusChip label={s.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'} tone={s.status === 'ACTIVE' ? 'success' : 'neutral'} />, width: 110 },
            { key: 'u', header: 'Cập nhật', render: (s) => dateOf(s.updatedAt), width: 110 },
          ]}
        />
      )}
      <AppDialog open={adding} onClose={() => setAdding(false)} icon="home_work" title="Thêm trạm vệ tinh" confirmLabel="Thêm trạm" confirmDisabled={!v.name || !v.address} busy={save.isPending} onConfirm={() => save.mutate(v)} width={420}>
        <TextField label="Tên trạm" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Trạm Thủ Đức" />
        <TextField label="Địa chỉ" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
        <TextField label="Điện thoại trực" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
        <TextField label="Khu vực phụ trách" value={v.coverage} onChange={(e) => setV({ ...v, coverage: e.target.value })} />
      </AppDialog>
    </>
  )
}
