import { useNavigate } from 'react-router'
import { Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import { crewPath } from '@/features/auth/roles'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { dateOf, timeOf } from '@/shared/lib/format'
import { SLOT_LABEL, AMBULANCE_TYPE } from '@/shared/lib/labels'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useClockIn, useClockOut } from '@/shared/api/clock'
import { useCrewHome, useIncomingOrderRedirect, useReturned } from '../api'
import { CrewMenu, Field, MemberChips } from '../components/CrewParts'

/** C-02: today's shift, clock-in for the whole crew, recent missions. */
export function CrewHomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data } = useCrewHome()
  const returned = useReturned()
  const clockIn = useClockIn()
  const clockOut = useClockOut()
  useIncomingOrderRedirect(data?.pendingOrderId)
  if (!user) return null
  const role = user.role as keyof typeof crewPath
  if (!data) return <CircularProgress sx={{ m: 'auto' }} />
  const { unit, shift } = data
  const today = new Date().toISOString()
  return (
    <>
      <MobileHeader title={`Chào ${user.displayName}`} subtitle={`${user.unitName} · ${user.position}`} actions={<CrewMenu bell />} />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
        {data.activeOrderId && unit?.order && (
          <Notice tone="error" icon="emergency" action={<Button variant="contained" color="error" size="small" onClick={() => navigate(`/crew/${crewPath[role]}/mission`)}>Mở</Button>}>
            Đang làm nhiệm vụ <b>#{unit.order.incidentId}</b> · {unit.order.priority}
          </Notice>
        )}
        {unit?.status === 'RETURNING' && (
          <Notice tone="info" icon="home_work" action={<Button variant="contained" size="small" disabled={returned.isPending} onClick={() => returned.mutate()}>Đã về trạm</Button>}>
            Nhiệm vụ đã xong, xe đang về {unit.stationName}. Bấm khi xe tới trạm để trạm kiểm tra và đưa xe sẵn sàng lại.
          </Notice>
        )}
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }}>
            <Typography variant="subtitle1" sx={{ flex: 1, fontWeight: 400 }}>
              Ca trực hôm nay
            </Typography>
            {data.clockedInAt ? <StatusChip label={`Đã vào ca ${timeOf(data.clockedInAt)}`} tone="success" /> : <StatusChip label="Chưa vào ca" tone="caution" />}
          </Stack>
          <Stack spacing={1.25}>
            <Field label="Ca">
              {shift ? `${SLOT_LABEL[shift.slot].replace(' · ', ' · ')}${shift.inProgress ? ' · đang diễn ra' : shift.startsInMin > 0 ? ` · bắt đầu sau ${shift.startsInMin} phút` : ''}${shift.date !== today.slice(0, 10) && !shift.inProgress ? ` · ${dateOf(shift.date + 'T12:00:00Z').slice(0, 5)}` : ''}` : 'Không có ca hôm nay'}
            </Field>
            <Field label="Xe">{unit ? `${unit.plate} · ${AMBULANCE_TYPE[unit.type]} · ${unit.crewName}` : 'Chưa thuộc đơn vị xe nào'}</Field>
          </Stack>
        </Paper>
        {unit && <MemberChips members={unit.members} />}
        {data.clockedInAt ? (
          <Button variant="outlined" size="large" startIcon={<Icon name="logout" size={18} />} disabled={!!data.activeOrderId || clockOut.isPending} onClick={() => clockOut.mutate()}>
            Ra ca
          </Button>
        ) : (
          <Button variant="contained" size="large" startIcon={<Icon name="schedule" size={18} />} disabled={clockIn.isPending} onClick={() => clockIn.mutate()}>
            Vào ca
          </Button>
        )}
        <Button variant="outlined" size="large" startIcon={<Icon name="calendar_month" size={18} />} onClick={() => navigate('/crew/schedule')}>
          Xem lịch trực
        </Button>
        <Notice tone="caution">Xe chỉ nhận lệnh mới khi cả kíp đã vào ca. Hết ca giữa nhiệm vụ: hoàn tất nhiệm vụ đó, không nhận lệnh mới.</Notice>
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 400, mb: 1 }}>
            Nhiệm vụ gần đây
          </Typography>
          <Stack spacing={1.5}>
            {data.recent.map((r) => (
              <Box key={r.incidentId + r.at}>
                <Typography variant="caption" color="text.secondary">
                  #{r.incidentId} · {dateOf(r.at) === dateOf(today) ? 'hôm nay' : dateOf(r.at)} {timeOf(r.at)}
                </Typography>
                <Typography sx={{ fontSize: 15 }}>{r.result}</Typography>
              </Box>
            ))}
            {!data.recent.length && (
              <Typography variant="body2" color="text.secondary">
                Chưa có nhiệm vụ nào.
              </Typography>
            )}
          </Stack>
        </Paper>
      </Stack>
    </>
  )
}
