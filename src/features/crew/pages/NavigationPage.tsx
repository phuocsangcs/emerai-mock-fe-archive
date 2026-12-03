import { useNavigate } from 'react-router'
import { Box, CircularProgress, IconButton, Paper, Stack, Typography } from '@mui/material'
import type { MissionView } from '@/shared/api/views'
import { km, timeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { MapView } from '@/shared/ui/MapView'
import { EmptyMission } from '../components/CrewParts'
import { useMission } from '../api'

const STREETS = ['Điện Biên Phủ', 'Ba Tháng Hai', 'Lý Thường Kiệt', 'Nguyễn Tri Phương', 'Cách Mạng Tháng 8', 'Hùng Vương', 'Sư Vạn Hạnh', 'Tô Hiến Thành']

/** Turn instruction derived from the grid route: distance to the corner, then the street. */
function instruction(m: MissionView) {
  const r = m.order.route!
  const p = m.order.progress ?? 0
  const left = r.distanceKm * (1 - p)
  const seed = m.order.id.charCodeAt(m.order.id.length - 1)
  const corner = Math.max(0, r.distanceKm * 0.55 - r.distanceKm * p)
  if (corner > 0.05) return { dist: corner < 1 ? `${Math.round(corner * 10) * 100} m` : km(Math.round(corner * 10) / 10), text: `Rẽ ${seed % 2 ? 'phải' : 'trái'} vào ${STREETS[seed % STREETS.length]}`, icon: seed % 2 ? 'turn_right' : 'turn_left' }
  if (left > 0.08) return { dist: left < 1 ? `${Math.round(left * 10) * 100} m` : km(Math.round(left * 10) / 10), text: `Đi thẳng theo ${STREETS[(seed + 3) % STREETS.length]}`, icon: 'straight' }
  return { dist: 'Đã đến', text: r.purpose === 'HOSPITAL' ? 'Vào cổng Cấp cứu' : 'Điểm đến ở bên phải', icon: 'flag' }
}

/** CDR-02: driver navigation with live route, ETA and destination changes. */
export function NavigationPage() {
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m) return <EmptyMission />
  const moving = !!m.order.route && (m.order.status === 'EN_ROUTE' || m.order.status === 'TRANSPORTING')
  const dest = m.order.status === 'TRANSPORTING' || m.order.status === 'AT_HOSPITAL' ? m.hospital : null
  const destPos = dest?.location ?? m.incident.location
  const ins = moving ? instruction(m) : null
  const etaAt = m.order.remainingMin !== null ? new Date(Date.now() + m.order.remainingMin * 60_000).toISOString() : null
  const changed = m.notice && m.incidentPatients.some((p) => p.id === m.patient?.id) && m.order.departedAt && m.notice.sentAt > m.order.departedAt
  return (
    <Box sx={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ position: 'absolute', inset: 0 }}>
        <MapView
          markers={[
            { id: 'dest', kind: dest ? 'hospital' : 'incident', position: destPos },
            { id: m.unit.id, kind: 'unit', position: m.unit.position, status: m.unit.status },
          ]}
          routes={moving ? [{ id: 'r', from: m.unit.position, to: destPos, tone: dest ? 'hospital' : 'scene' }] : []}
          fit={[m.unit.position, destPos]}
          minZoomSpan={180}
        />
      </Box>
      {ins && (
        <Paper variant="elevation" elevation={3} sx={{ position: 'relative', m: 1.5, bgcolor: 'primary.main', color: '#fff', p: 1.75, zIndex: 7 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 1, border: '2px solid #fff', display: 'grid', placeItems: 'center' }}>
              <Icon name={ins.icon} size={26} />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 24, fontWeight: 500, lineHeight: 1.1 }}>{ins.dist}</Typography>
              <Typography sx={{ fontSize: 15 }}>{ins.text}</Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} sx={{ mt: 1.25, p: 1, borderRadius: 1, bgcolor: 'rgba(0,0,0,.25)', alignItems: 'center' }}>
            <Icon name="sync" size={16} />
            <Typography variant="caption">Tuyến tính theo tình trạng giao thông hiện tại · tự tính lại khi kẹt xe</Typography>
          </Stack>
        </Paper>
      )}
      <Box sx={{ flex: 1 }} />
      <Paper variant="elevation" elevation={4} sx={{ position: 'relative', zIndex: 7, borderRadius: '16px 16px 0 0', p: 2 }}>
        <Stack direction="row" sx={{ alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontSize: 24, color: 'success.main' }}>
              {moving ? `${m.order.remainingMin} phút` : m.order.status === 'ON_SCENE' ? 'Tại hiện trường' : m.order.status === 'AT_HOSPITAL' ? 'Đã đến bệnh viện' : 'Chờ nhận lệnh'}
              {moving && (
                <Typography component="span" sx={{ fontSize: 14, color: 'text.secondary', ml: 1 }}>
                  {km(Math.max(0.1, Math.round(m.order.route!.distanceKm * (1 - (m.order.progress ?? 0)) * 10) / 10))} · đến {timeOf(etaAt)}
                </Typography>
              )}
            </Typography>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mt: 0.5 }}>
              <Icon name={dest ? 'local_hospital' : 'emergency'} size={16} color={dest ? '#006A60' : '#B3261E'} />
              <Typography variant="body2">{dest ? `${dest.name} · ${dest.gate}` : m.incident.address}</Typography>
            </Stack>
          </Box>
          <IconButton aria-label="Đóng dẫn đường" onClick={() => navigate('/crew/driver/mission')} sx={{ bgcolor: 'container.secondary' }}>
            <Icon name="close" />
          </IconButton>
        </Stack>
        {changed && dest && (
          <Stack direction="row" spacing={1} sx={{ mt: 1.5, p: 1.25, borderRadius: 1, bgcolor: 'tertiary.container', alignItems: 'center' }}>
            <Icon name="swap_horiz" size={18} />
            <Typography variant="caption">
              Bác sĩ đổi điểm đến lúc {timeOf(m.notice!.sentAt)} · tuyến đường và ETA đã cập nhật
            </Typography>
          </Stack>
        )}
      </Paper>
    </Box>
  )
}
