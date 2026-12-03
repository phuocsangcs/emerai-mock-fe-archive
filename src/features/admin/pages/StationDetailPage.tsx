import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Box, Button, CircularProgress, Stack, TextField } from '@mui/material'
import { dateOf } from '@/shared/lib/format'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { MapView } from '@/shared/ui/MapView'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useSaveStation, useStation } from '../api'
import { ACCOUNT_STATUS } from './UsersPage'

/** AD-08: one station: master data, fleet, accounts and location. */
export function StationDetailPage() {
  const { stationId } = useParams()
  const navigate = useNavigate()
  const { data: s } = useStation(stationId)
  const [edit, setEdit] = useState(false)
  const [v, setV] = useState({ name: '', address: '', phone: '', coverage: '', leadDoctor: '' })
  const save = useSaveStation(() => setEdit(false))
  if (!s) return <CircularProgress />
  const open = () => (setV({ name: s.name, address: s.address, phone: s.phone, coverage: s.coverage, leadDoctor: s.leadDoctor }), setEdit(true))
  return (
    <>
      <PageHeader
        back="/admin/stations"
        title={
          <Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
            <span>Trạm vệ tinh {s.name.replace('Trạm ', '')}</span>
            <StatusChip label={s.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng'} tone={s.status === 'ACTIVE' ? 'success' : 'neutral'} />
          </Stack>
        }
        subtitle={`${s.address} · ${s.ambulances} xe · ${s.accounts.length} tài khoản · cập nhật ${dateOf(s.updatedAt)} bởi ${s.updatedBy}`}
        actions={
          <Button variant="outlined" startIcon={<Icon name="edit" size={18} />} onClick={open}>
            Sửa thông tin
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <SectionCard title="Thông tin trạm">
            <InfoGrid
              items={[
                { label: 'Địa chỉ', value: s.address },
                { label: 'Điện thoại trực', value: s.phone },
                { label: 'Ngày hoạt động', value: `${s.openedAt.slice(5, 7)}/${s.openedAt.slice(0, 4)}` },
                { label: 'Toạ độ', value: `${s.location.lat.toFixed(4)}, ${s.location.lng.toFixed(4)}` },
                { label: 'Khu vực phụ trách', value: s.coverage },
                { label: 'Phụ trách chuyên môn', value: s.leadDoctor || '—' },
              ]}
            />
          </SectionCard>
          <SectionCard title="Xe của trạm">
            <DataTable
              bare
              rows={s.fleet}
              rowKey={(a) => a.id}
              columns={[
                { key: 'p', header: 'Biển số', strong: true, render: (a) => a.plate },
                { key: 't', header: 'Loại', render: (a) => a.type, width: 60 },
                { key: 's', header: 'Trạng thái', render: (a) => <StatusChip label={a.readiness === 'READY' ? 'Sẵn sàng' : 'Bảo dưỡng'} tone={a.readiness === 'READY' ? 'success' : 'caution'} />, width: 110 },
                { key: 'k', header: 'Kíp gán', render: (a) => (a.crewName ? `${a.crewName} · ${a.members.length}/3` : '—') },
              ]}
            />
          </SectionCard>
        </Stack>
        <Stack spacing={2}>
          <SectionCard title={`Tài khoản thuộc trạm · ${s.accounts.length}`}>
            <DataTable
              bare
              dense
              rows={s.accounts}
              rowKey={(a) => a.id}
              onRowClick={(a) => navigate(`/admin/users/${a.id}`)}
              columns={[
                { key: 'n', header: 'Họ tên', render: (a) => a.name },
                { key: 'p', header: 'Vai trò', render: (a) => a.position },
                { key: 's', header: '', render: (a) => <StatusChip label={`${ACCOUNT_STATUS[a.status].label}${a.status === 'LOCKED' ? ` · ${a.failedAttempts} lần sai` : ''}`} tone={ACCOUNT_STATUS[a.status].tone} />, width: 150 },
              ]}
            />
          </SectionCard>
          <SectionCard title="Vị trí trạm" meta={`bán kính phụ trách ${s.coverageRadiusKm} km`} flush sx={{ height: 260 }}>
            <Box sx={{ flex: 1, minHeight: 200 }}>
              <MapView markers={[{ id: s.id, kind: 'station', position: s.location, label: s.name }]} minZoomSpan={300} />
            </Box>
          </SectionCard>
        </Stack>
      </Box>
      <AppDialog open={edit} onClose={() => setEdit(false)} icon="edit" title={`Sửa ${s.name}`} confirmLabel="Lưu" busy={save.isPending} onConfirm={() => save.mutate({ id: s.id, ...v })} width={420}>
        {(['name', 'address', 'phone', 'coverage', 'leadDoctor'] as const).map((k) => (
          <TextField key={k} label={{ name: 'Tên trạm', address: 'Địa chỉ', phone: 'Điện thoại trực', coverage: 'Khu vực phụ trách', leadDoctor: 'Phụ trách chuyên môn' }[k]} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        ))}
      </AppDialog>
    </>
  )
}
