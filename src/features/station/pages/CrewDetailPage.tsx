import { useNavigate, useParams } from 'react-router'
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { dateOf, timeOf } from '@/shared/lib/format'
import { SLOT_LABEL, AMBULANCE_TYPE } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { useCrew, useCrewShifts } from '../api'
import { ROLE_LABEL } from './PersonnelPage'

/** ST-06: one crew: members, paired vehicle and upcoming shifts. */
export function CrewDetailPage() {
  const { crewId } = useParams()
  const navigate = useNavigate()
  const { data: c } = useCrew(crewId)
  const shifts = useCrewShifts(crewId)
  if (!c) return <CircularProgress />
  const today = dateOf(new Date().toISOString())
  return (
    <>
      <PageHeader
        back="/station/crews"
        title={
          <Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
            <span>{c.name}</span>
            <StatusChip label={`${c.members.length}/3`} tone="info" />
            <StatusChip label={c.complete ? 'Đủ 3 vai trò' : 'Thiếu thành viên'} tone={c.complete ? 'success' : 'warning'} />
          </Stack>
        }
        subtitle={`lập bởi ${c.createdBy}`}
        actions={
          <Button variant="outlined" startIcon={<Icon name="edit" size={18} />} onClick={() => navigate('/station/crews')}>
            Sửa kíp
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <SectionCard title="Thành viên">
          <Stack spacing={1.5}>
            {c.members.map((m) => (
              <Stack key={m.id} direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                <UserAvatar name={m.name} />
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {m.displayName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {ROLE_LABEL[m.slot]} · {m.licenseNo ?? '—'}
                  </Typography>
                </Box>
                <StatusChip label={m.clockedInAt ? `Đã nhận ca · ${timeOf(m.clockedInAt)}` : 'Chưa vào ca'} tone={m.clockedInAt ? 'success' : 'neutral'} />
              </Stack>
            ))}
          </Stack>
        </SectionCard>
        <SectionCard title={c.unitCode ? `Đang ghép trong đơn vị ${c.unitCode}` : 'Chưa ghép xe'}>
          {c.plate ? (
            <InfoGrid
              items={[
                { label: 'Biển số', value: c.plate },
                { label: 'Loại xe', value: c.ambulanceType ? AMBULANCE_TYPE[c.ambulanceType] : '—' },
                { label: 'Tình trạng', value: c.ambulanceState },
              ]}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Ghép kíp với một xe sẵn sàng ở trang Đơn vị.
            </Typography>
          )}
        </SectionCard>
        <Box sx={{ gridColumn: 'span 2' }}>
          <SectionCard title="Ca trực của kíp">
            <DataTable
              bare
              rows={shifts.data ?? []}
              rowKey={(s) => s.date + s.slot}
              empty="Chưa được xếp ca."
              columns={[
                { key: 'd', header: 'Ngày', render: (s) => (dateOf(s.date + 'T12:00:00Z') === today ? `Hôm nay ${s.date.slice(8)}/${s.date.slice(5, 7)}` : `${s.date.slice(8)}/${s.date.slice(5, 7)}`) },
                { key: 's', header: 'Ca', render: (s) => SLOT_LABEL[s.slot] },
                { key: 'u', header: 'Đơn vị', render: (s) => s.unit },
                { key: 't', header: '', render: (s) => <StatusChip label={s.state} tone={s.state === 'Đang trực' ? 'success' : 'neutral'} /> },
              ]}
            />
          </SectionCard>
        </Box>
      </Box>
    </>
  )
}
