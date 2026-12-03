import { useNavigate, useParams } from 'react-router'
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { dateOf, timeOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { useAmbulance } from '../api'
import { READINESS } from './AmbulancesPage'
import { AMBULANCE_TYPE } from '@/shared/lib/labels'

const ROLE = { DOCTOR: 'Bác sĩ', NURSE: 'Điều dưỡng', DRIVER: 'Lái xe' } as Record<string, string>

/** ST-05: one ambulance with its crew on shift and status history. */
export function AmbulanceDetailPage() {
  const { ambulanceId } = useParams()
  const { data: a } = useAmbulance(ambulanceId)
  const navigate = useNavigate()
  if (!a) return <CircularProgress />
  const today = dateOf(new Date().toISOString())
  return (
    <>
      <PageHeader
        back="/station/ambulances"
        title={
          <Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
            <span>{a.plate}</span>
            <StatusChip label={AMBULANCE_TYPE[a.type]} tone="info" />
            <StatusChip label={READINESS[a.readiness].label} tone={READINESS[a.readiness].tone} />
          </Stack>
        }
        subtitle={`${a.stationName} · ${a.model} · cập nhật trạng thái ${timeOf(a.updatedAt)}`}
        actions={
          <Button variant="outlined" startIcon={<Icon name="edit" size={18} />} onClick={() => navigate('/station/ambulances')}>
            Sửa thông tin
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <SectionCard title="Thông tin xe">
            <InfoGrid
              items={[
                { label: 'Loại xe', value: AMBULANCE_TYPE[a.type] },
                { label: 'Bảo dưỡng gần nhất', value: dateOf(a.lastServiceAt + 'T12:00:00Z') },
                { label: 'Trạm quản lý', value: a.stationName },
                { label: 'Bảo dưỡng tiếp theo', value: dateOf(a.nextServiceAt + 'T12:00:00Z') },
              ]}
            />
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>
              Trang bị
            </Typography>
            <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap', mt: 0.5 }}>
              {a.equipment.map((x) => (
                <StatusChip key={x} label={x} tone="info" />
              ))}
            </Stack>
          </SectionCard>
          <SectionCard title={a.unitCode ? `Đơn vị ${a.unitCode} · ${a.crewName}` : 'Chưa ghép đơn vị'}>
            <Stack spacing={1.25}>
              {a.members.map((m) => (
                <Stack key={m.id} direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <UserAvatar name={m.name} />
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2">{m.displayName}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {ROLE[m.role]}
                    </Typography>
                  </Box>
                  <StatusChip label={m.clockedInAt ? `Đã nhận ca · ${timeOf(m.clockedInAt)}` : 'Chưa vào ca'} tone={m.clockedInAt ? 'success' : 'neutral'} />
                </Stack>
              ))}
              {!a.members.length && (
                <Typography variant="body2" color="text.secondary">
                  Ghép xe với một kíp ở trang Đơn vị.
                </Typography>
              )}
            </Stack>
          </SectionCard>
        </Stack>
        <SectionCard title="Lịch sử trạng thái">
          <DataTable
            bare
            rows={a.history}
            rowKey={(h) => h.at + h.status}
            columns={[
              { key: 't', header: 'Thời gian', render: (h) => (dateOf(h.at) === today ? timeOf(h.at) : dateOf(h.at).slice(0, 5)), width: 90 },
              { key: 's', header: 'Trạng thái', render: (h) => h.status },
              { key: 'n', header: 'Ghi chú', render: (h) => h.note || '—' },
            ]}
          />
        </SectionCard>
      </Box>
    </>
  )
}
