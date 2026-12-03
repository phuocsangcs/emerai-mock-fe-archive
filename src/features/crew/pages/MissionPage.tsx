import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Drawer,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import type { MissionView } from '@/shared/api/views'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { useNow } from '@/shared/api/useLastSync'
import { ago, km, timeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { useToast } from '@/shared/ui/toast'
import { useArrive, useForceMajeure, useIncomingOrderRedirect, useMission } from '../api'
import {
  CallDispatcherButton,
  CrewMenu,
  EmptyMission,
  Field,
  MissionStepper,
} from '../components/CrewParts'
import { basicAnswers, symptomLines } from '@/shared/lib/caseFacts'
import { complaintName } from '@/shared/lib/triage'

type Role = 'DOCTOR' | 'NURSE' | 'DRIVER'
const base = {
  DOCTOR: '/crew/doctor/mission',
  NURSE: '/crew/nurse/mission',
  DRIVER: '/crew/driver/mission',
}

const REASONS = [
  'Xe hỏng hệ thống phanh, không thể tiếp tục',
  'Xe va chạm giao thông',
  'Đường bị chặn, không có tuyến thay thế',
  'Thành viên kíp gặp sự cố sức khoẻ',
]

function ForceMajeureSheet({
  open,
  onClose,
  m,
}: {
  open: boolean
  onClose: () => void
  m: MissionView
}) {
  const [reason, setReason] = useState(REASONS[0])
  const [needsHelp, setNeedsHelp] = useState(false)
  const send = useForceMajeure(onClose)
  return (
    <Drawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            maxWidth: 430,
            mx: 'auto',
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            p: 2,
            pb: 3,
          },
        },
      }}
    >
      <Box
        sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'outline.main', mx: 'auto', mb: 2 }}
      />
      <Typography sx={{ fontSize: 18, mb: 1.5 }}>Báo bất khả kháng · xin xe thay thế</Typography>
      <TextField
        select
        label="Lý do"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        fullWidth
        slotProps={{ select: { native: true } }}
        size="medium"
      >
        {REASONS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </TextField>
      <Paper sx={{ mt: 1.5, p: 1.5, bgcolor: 'surface.low' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '100px 1fr',
            rowGap: 1,
            columnGap: 1.5,
            fontSize: 13,
          }}
        >
          <span>Vị trí hiện tại</span>
          <span>
            {m.unit.positionLabel} (GPS {timeOf(m.unit.positionAt)})
          </span>
          <span>Lệnh · sự cố</span>
          <span>
            #{m.order.id} · sự cố #{m.incident.id}
          </span>
          <span>Bệnh nhân</span>
          <span>{m.patient ? `${m.patient.label} · đã gán cho xe` : 'Chưa gán cho xe'}</span>
          <span>Gửi tới</span>
          <span>{m.unit.stationName} · điều phối viên được báo tự động</span>
        </Box>
      </Paper>
      <FormControlLabel
        sx={{ mt: 1 }}
        control={<Switch checked={needsHelp} onChange={(e) => setNeedsHelp(e.target.checked)} />}
        label="Cần hỗ trợ khẩn (kíp gặp nguy hiểm)"
      />
      <Button
        fullWidth
        variant="contained"
        size="large"
        sx={{ mt: 1.5 }}
        startIcon={<Icon name="send" size={18} />}
        disabled={send.isPending}
        onClick={() => send.mutate({ orderId: m.order.id, reason, needsHelp })}
      >
        Gửi yêu cầu thay xe
      </Button>
    </Drawer>
  )
}

/** CD-01 / CN-01 / CDR-01: the mission of the crew, with role-specific actions. */
export function MissionPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { data: m, isLoading } = useMission()
  const arrive = useArrive()
  const now = useNow()
  const [sheet, setSheet] = useState(false)
  useIncomingOrderRedirect(m?.order.status === 'SENT' ? m.order.id : null)
  if (!user) return null
  const role = user.role as Role
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader title="Nhiệm vụ" actions={<CrewMenu />} />
        <EmptyMission />
      </>
    )

  const { order: o, incident: i, unit, patient } = m
  const lead = unit.members.find((x) => x.role === 'DOCTOR')
  const me = unit.members.find((x) => x.id === user.id)
  const pendingReplacement = m.replacement?.status === 'PENDING'
  const toHospital = o.status === 'TRANSPORTING' || o.status === 'AT_HOSPITAL'
  const navLabel =
    o.status === 'EN_ROUTE'
      ? `Đến hiện trường · ${o.remainingMin ?? '?'} phút`
      : o.status === 'TRANSPORTING'
        ? `Đến ${m.hospital?.name ?? 'bệnh viện'} · ${o.remainingMin ?? '?'} phút`
        : null
  const remainKm =
    o.route && o.progress !== null
      ? km(Math.max(0.1, Math.round(o.route.distanceKm * (1 - o.progress) * 10) / 10))
      : ''

  // Primary action by stage and role.
  let primary: { label: string; icon: string; onClick: () => void; disabled?: boolean } | null =
    null
  if (o.status === 'EN_ROUTE')
    primary = {
      label:
        role === 'DRIVER'
          ? 'Xác nhận đã đến hiện trường'
          : role === 'DOCTOR'
            ? 'Cập nhật: đã đến hiện trường'
            : 'Ghi mốc: đã đến hiện trường',
      icon: role === 'DRIVER' ? 'check' : 'location_on',
      onClick: () => arrive.mutate(o.id),
      disabled: arrive.isPending || pendingReplacement,
    }
  else if (o.status === 'ON_SCENE')
    primary =
      role === 'DOCTOR'
        ? patient
          ? {
              label: 'Chọn bệnh viện tiếp nhận',
              icon: 'local_hospital',
              onClick: () => navigate(`${base.DOCTOR}/hospital`),
            }
          : {
              label: 'Chọn bệnh nhân cho xe',
              icon: 'person_check',
              onClick: () => navigate(`${base.DOCTOR}/patients`),
            }
        : role === 'NURSE'
          ? {
              label: patient ? 'Mở hồ sơ bệnh nhân' : 'Chờ bác sĩ gán bệnh nhân · mở hồ sơ',
              icon: 'medical_services',
              onClick: () => navigate(`${base.NURSE}/patient`),
            }
          : null
  else if (o.status === 'TRANSPORTING')
    primary =
      role === 'DRIVER' || m.geofence
        ? {
            label: 'Xác nhận đã đến bệnh viện',
            icon: 'check',
            onClick: () => arrive.mutate(o.id),
            disabled: arrive.isPending,
          }
        : {
            label: 'Theo dõi bệnh viện tiếp nhận',
            icon: 'local_hospital',
            onClick: () => navigate(`${base[role]}/hospital`),
          }
  else if (o.status === 'AT_HOSPITAL')
    primary =
      role === 'DRIVER'
        ? null
        : {
            label: role === 'DOCTOR' ? 'Xác nhận kết quả nhiệm vụ' : 'Ghi kết quả nhiệm vụ',
            icon: 'task_alt',
            onClick: () => navigate(`${base[role]}/outcome`),
          }

  return (
    <>
      <MobileHeader
        title={`Nhiệm vụ #${i.id}`}
        subtitle={`Xe ${unit.plate} · ${role === 'DOCTOR' ? `${user.displayName} (phụ trách)` : (me?.displayName ?? user.displayName)}`}
        actions={
          <>
            <CallDispatcherButton />
            <CrewMenu />
          </>
        }
      />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
        {m.geofence && (
          <Notice tone="caution" icon="my_location">
            GPS: xe đã vào phạm vi 50 m của {toHospital ? 'bệnh viện' : 'hiện trường'} — xác nhận đã
            đến?
          </Notice>
        )}
        {pendingReplacement && (
          <Notice tone="error" icon="warning">
            Đã báo bất khả kháng lúc {timeOf(m.replacement!.at)} · {m.replacement!.reason}. Đang chờ
            trạm cử xe thay thế.
          </Notice>
        )}
        {!navigator.onLine && (
          <Notice tone="caution" icon="cloud_off">
            Mất kết nối · cập nhật đang chờ gửi, sẽ tự gửi lại
          </Notice>
        )}
        <MissionStepper stage={m.stage} />
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
            <PriorityChip level={i.priority} />
            <Typography sx={{ fontSize: 16, fontWeight: 500 }}>{i.title}</Typography>
          </Stack>
          <Stack spacing={1.25}>
            <Field label={role === 'DRIVER' ? 'Địa chỉ đã xác nhận' : 'Địa chỉ'}>{i.address}</Field>
            {role === 'DRIVER' ? (
              <>
                <Field label="Điểm đến hiện tại">
                  {toHospital
                    ? `${m.hospital?.name ?? 'Bệnh viện'} · ${m.hospital?.gate ?? 'cổng Cấp cứu'}`
                    : `Hiện trường${i.dispatcherNote ? ' · ' + i.dispatcherNote.toLowerCase() : ''}`}
                </Field>
                <Field label="Vị trí xe (GPS)">
                  Đang gửi tự động · cập nhật {ago(unit.positionAt, now)}
                </Field>
              </>
            ) : (
              <>
                <Field label="Lý do gọi">
                  {[complaintName(i.complaintCode) || i.reason, basicAnswers(i)]
                    .filter(Boolean)
                    .join(' · ')}
                </Field>
                <Field label="Triệu chứng">
                  {symptomLines(i.symptoms).length
                    ? symptomLines(i.symptoms).map((l) => <div key={l}>{l}</div>)
                    : '—'}
                </Field>
                {i.hazards && i.hazards !== 'Không có nguy hiểm' && (
                  <Field label="Nguy hiểm tại hiện trường">{i.hazards}</Field>
                )}
                <Field label="Bệnh nhân của xe">
                  {patient
                    ? `${patient.label} · ${patient.summary}`
                    : `Chưa gán · ${role === 'NURSE' ? `chờ ${lead?.displayName ?? 'bác sĩ'} gán sau khi đánh giá` : `người gọi mô tả ${i.estimatedPatients} bệnh nhân (sơ bộ)`}`}
                </Field>
              </>
            )}
          </Stack>
          {role !== 'DRIVER' && (
            <Button
              size="small"
              sx={{ mt: 1.25, ml: -1 }}
              endIcon={<Icon name="chevron_right" size={18} />}
              onClick={() => navigate(`${base[role]}/case`)}
            >
              Xem chi tiết ca
            </Button>
          )}
        </Paper>
        {navLabel && (
          <ButtonBase
            onClick={() =>
              role === 'DRIVER'
                ? navigate(`${base.DRIVER}/navigation`)
                : toast('Bản đồ tuyến đường mở ở ứng dụng của tài xế', 'info')
            }
            sx={{
              p: 1.75,
              borderRadius: 1,
              bgcolor: 'container.primary',
              justifyContent: 'flex-start',
              gap: 1.5,
              textAlign: 'left',
            }}
          >
            <Icon name="navigation" size={26} />
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{navLabel}</Typography>
              <Typography variant="caption">
                {remainKm} · cập nhật {ago(unit.positionAt, now)}
              </Typography>
            </Box>
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                bgcolor: 'primary.main',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Icon name="chevron_right" />
            </Box>
          </ButtonBase>
        )}
        {o.status === 'ON_SCENE' && (
          <Paper sx={{ p: 1.5, display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <Icon name="location_on" color="#7B4EA8" />
            <Typography variant="body2" sx={{ flex: 1 }}>
              Tại hiện trường từ {timeOf(o.arrivedAt)}
              {role === 'DRIVER' ? ' · chờ bác sĩ chọn bệnh viện' : ''}
            </Typography>
          </Paper>
        )}
        {primary && (
          <Button
            variant="contained"
            size="large"
            sx={{ height: 52 }}
            startIcon={<Icon name={primary.icon} size={20} />}
            onClick={primary.onClick}
            disabled={primary.disabled}
          >
            {primary.label}
          </Button>
        )}
        {o.status === 'ON_SCENE' && role === 'DOCTOR' && (
          <Button
            variant="outlined"
            onClick={() => navigate(`${base.DOCTOR}/outcome`)}
            startIcon={<Icon name="assignment_turned_in" size={18} />}
          >
            Kết thúc nhiệm vụ không chuyển viện
          </Button>
        )}
        <Stack direction="row" spacing={1}>
          <Button
            fullWidth
            variant="contained"
            color="inherit"
            sx={{ bgcolor: 'container.primary', color: 'container.onPrimary' }}
            startIcon={<Icon name="support_agent" size={18} />}
            onClick={() => toast('Đang gọi điều phối viên · bàn điều phối 3 (giả lập)', 'info')}
          >
            Gọi điều phối viên
          </Button>
          <Button
            fullWidth
            variant="outlined"
            startIcon={<Icon name={role === 'NURSE' ? 'playlist_add' : 'warning'} size={18} />}
            disabled={pendingReplacement || o.status === 'AT_HOSPITAL'}
            onClick={() => setSheet(true)}
          >
            {role === 'DOCTOR'
              ? 'Báo bất khả kháng'
              : role === 'NURSE'
                ? 'Bổ sung thay xe'
                : 'Ghi sự cố xe'}
          </Button>
        </Stack>
      </Stack>
      <ForceMajeureSheet open={sheet} onClose={() => setSheet(false)} m={m} />
    </>
  )
}
