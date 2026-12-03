import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import { crewPath } from '@/features/auth/roles'
import { useNow } from '@/shared/api/useLastSync'
import { formatPhone, km } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { useAccept, useMission } from '../api'
import { MemberChips } from '../components/CrewParts'

const WINDOW_SEC = 60

/**
 * C-01: full-screen incoming order. Each crew member confirms on their own device; the order is
 * taken only when doctor, nurse and driver have all confirmed, then every device opens the mission.
 */
export function IncomingOrderPage() {
  const { orderId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  const now = useNow(500)
  const role = (user?.role ?? 'DOCTOR') as keyof typeof crewPath
  const accept = useAccept()
  const missionPath = `/crew/${crewPath[role]}/mission`
  const started = !!m && m.order.id === orderId && m.order.status !== 'SENT'

  // The last confirmation (on any device) starts the mission everywhere.
  useEffect(() => {
    if (started) navigate(missionPath, { replace: true })
  }, [started, missionPath, navigate])

  if (isLoading || started) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m || m.order.id !== orderId) {
    return (
      <Stack spacing={2} sx={{ m: 'auto', p: 4, alignItems: 'center', textAlign: 'center' }}>
        <Typography variant="subtitle1">Lệnh #{orderId} không còn chờ xác nhận.</Typography>
        <Button
          variant="contained"
          onClick={() => navigate(m ? missionPath : '/crew', { replace: true })}
        >
          {m ? 'Mở nhiệm vụ' : 'Về trang chủ'}
        </Button>
      </Stack>
    )
  }
  const accepted = m.order.acceptedBy
  const mine = !!user && accepted.includes(user.id)
  const waitingFor = m.unit.members.filter((x) => !accepted.includes(x.id))
  const left = Math.max(0, WINDOW_SEC - Math.floor((now - Date.parse(m.order.createdAt)) / 1000))
  const note = m.order.note || m.incident.dispatcherNote
  return (
    <Box
      sx={{
        flex: 1,
        bgcolor: '#B3261E',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        p: 2,
        pt: 4,
      }}
    >
      <Stack spacing={1.5} sx={{ alignItems: 'center' }}>
        <Box
          sx={{
            width: 88,
            height: 88,
            borderRadius: '50%',
            bgcolor: '#fff',
            display: 'grid',
            placeItems: 'center',
            animation: mine ? 'none' : 'emerai-ring 1.2s ease-in-out infinite',
            '@keyframes emerai-ring': { '50%': { transform: 'scale(1.06)' } },
          }}
        >
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              bgcolor: 'container.error',
              color: '#B3261E',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="ambulance" size={36} />
          </Box>
        </Box>
        <Typography sx={{ fontSize: 22, fontWeight: 700, letterSpacing: 0.5 }}>
          LỆNH ĐIỀU ĐỘNG MỚI
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{
            alignItems: 'center',
            bgcolor: 'rgba(0,0,0,.35)',
            px: 1.5,
            py: 0.75,
            borderRadius: 1,
          }}
        >
          <Icon name="timer" size={18} />
          <Typography sx={{ fontSize: 14, fontWeight: 500 }}>
            {left > 0
              ? `Xác nhận trong 00:${String(left).padStart(2, '0')}`
              : 'Quá thời gian xác nhận · điều phối viên đã được báo'}
          </Typography>
        </Stack>
      </Stack>
      <Paper sx={{ mt: 2, p: 2, color: 'text.primary' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <PriorityChip level={m.incident.priority} />
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            #{m.incident.id}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Xe {m.unit.plate}
          </Typography>
        </Stack>
        <Typography sx={{ fontSize: 22, mt: 1 }}>{m.incident.title}</Typography>
        <Stack spacing={1.25} sx={{ mt: 1.5 }}>
          {[
            ['location_on', m.incident.address],
            [
              'route',
              `${km(m.toScene.distanceKm)} · dự kiến ${m.toScene.etaMinutes} phút theo giao thông hiện tại`,
            ],
            ['person', `Ước tính ${m.incident.estimatedPatients} bệnh nhân · chưa gán cho xe`],
            [
              'call',
              `Người gọi: ${formatPhone(m.incident.callerPhone)} (${m.incident.callerRelation.toLowerCase()})`,
            ],
          ].map(([icon, text]) => (
            <Stack key={icon} direction="row" spacing={1.25}>
              <Icon name={icon} size={20} color="#44474E" />
              <Typography sx={{ fontSize: 15 }}>{text}</Typography>
            </Stack>
          ))}
        </Stack>
        {note && (
          <Box
            sx={{
              mt: 1.5,
              p: 1.25,
              borderRadius: 1,
              bgcolor: 'container.primary',
              display: 'flex',
              gap: 1,
            }}
          >
            <Icon name="info" size={18} />
            <Typography variant="caption">Điều phối viên: {note}</Typography>
          </Box>
        )}
      </Paper>
      <Box sx={{ mt: 1.5, color: 'text.primary' }}>
        <MemberChips members={m.unit.members} accepted={accepted} />
      </Box>
      <Box sx={{ flex: 1 }} />
      <Button
        size="large"
        variant="contained"
        color="inherit"
        disabled={mine || accept.isPending}
        onClick={() => accept.mutate(m.order.id)}
        startIcon={<Icon name={mine ? 'hourglass_top' : 'check'} size={20} />}
        sx={{
          bgcolor: '#fff',
          color: '#B3261E',
          height: 56,
          fontSize: 15,
          '&:hover': { bgcolor: '#fff1ef' },
          '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,.85)', color: '#5C1410' },
        }}
      >
        {mine
          ? `Đã xác nhận · chờ ${waitingFor.map((x) => x.short).join(', ')}`
          : 'Xác nhận nhận lệnh'}
      </Button>
      <Typography sx={{ fontSize: 11.5, textAlign: 'center', mt: 1.5, opacity: 0.9 }}>
        Lệnh chỉ bắt đầu khi cả {m.unit.members.length} thành viên của kíp đã xác nhận.
      </Typography>
    </Box>
  )
}
