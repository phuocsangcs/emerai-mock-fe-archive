import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Fab,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import type { Avpu, Vitals } from '@/shared/api/types'
import { AVPU } from '@/shared/lib/labels'
import {
  VITAL_FIELDS as FIELDS,
  showVital as show,
  type VitalValues as V,
} from '@/shared/lib/vitals'
import { VitalsHistory } from '@/shared/ui/VitalsHistory'
import type { PatientView } from '@/shared/api/views'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { timeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip, priorityLabel } from '@/shared/ui/PriorityChip'
import { useAddCare, useMission, useUpdatePatient } from '../api'
import { EmptyMission } from '../components/CrewParts'

function VitalsDialog({
  open,
  onClose,
  p,
}: {
  open: boolean
  onClose: () => void
  p: PatientView
}) {
  const [v, setV] = useState<V>(() => {
    const {
      at: _at,
      by: _by,
      ...rest
    } = p.vitals ?? { at: '', bp: '120/80', pulse: 80, spo2: 98, rr: 16, avpu: 'ALERT', temp: 36.8 }
    return rest
  })
  const save = useUpdatePatient()
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Ghi sinh hiệu</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, pt: 1 }}>
          {FIELDS.map((f) =>
            f.key === 'avpu' ? (
              <TextField
                key={f.key}
                select
                label={f.unit ? `${f.label} (${f.unit})` : f.label}
                value={v.avpu}
                onChange={(e) => setV((x) => ({ ...x, avpu: e.target.value as Avpu }))}
              >
                {(Object.keys(AVPU) as Avpu[]).map((k) => (
                  <MenuItem key={k} value={k}>
                    {AVPU[k]}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              <TextField
                key={f.key}
                label={f.unit ? `${f.label} (${f.unit})` : f.label}
                value={v[f.key]}
                onChange={(e) =>
                  setV((x) => ({
                    ...x,
                    [f.key]:
                      f.key === 'bp'
                        ? e.target.value
                        : Number(e.target.value.replace(',', '.')) || 0,
                  }))
                }
                slotProps={{ htmlInput: { inputMode: f.key === 'bp' ? 'text' : 'decimal' } }}
              />
            ),
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Huỷ</Button>
        <Button
          variant="contained"
          disabled={save.isPending}
          onClick={() => save.mutate({ id: p.id, vitals: v }, { onSuccess: onClose })}
        >
          Lưu sinh hiệu
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/** One block of the record: a title row with optional actions, then its content. */
function Section({
  title,
  meta,
  action,
  children,
}: {
  title: string
  meta?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{title}</Typography>
          {meta && (
            <Typography variant="caption" color="text.secondary" component="div">
              {meta}
            </Typography>
          )}
        </Box>
        {action}
      </Stack>
      {children}
    </Paper>
  )
}

/** Latest set as tiles, abnormal values highlighted. Tapping a tile opens the entry dialog. */
function LatestVitals({ v, onEdit }: { v: Vitals; onEdit: () => void }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
      {FIELDS.map((f) => {
        const bad = f.bad(v)
        return (
          <ButtonBase
            key={f.key}
            onClick={onEdit}
            sx={{
              display: 'block',
              textAlign: 'left',
              p: 1.5,
              borderRadius: 1,
              bgcolor: bad ? 'container.error' : 'surface.low',
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center' }}>
              <Typography variant="caption" sx={{ flex: 1, fontWeight: 500 }}>
                {f.label}
              </Typography>
              {bad && <Icon name="warning" size={16} color="#B3261E" />}
            </Stack>
            <Typography
              sx={{
                fontSize: f.key === 'avpu' ? 17 : 24,
                mt: 0.5,
                lineHeight: f.key === 'avpu' ? '32px' : undefined,
              }}
            >
              {show(f, v)}
              <Box component="span" sx={{ fontSize: 11, ml: 0.5, color: 'text.secondary' }}>
                {f.unit}
              </Box>
            </Typography>
          </ButtonBase>
        )
      })}
    </Box>
  )
}

/** CD-02 / CN-02: the patient assigned to this vehicle (one per vehicle), all on one page. */
export function PatientRecordPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  const update = useUpdatePatient()
  const addCare = useAddCare()
  const [history, setHistory] = useState(false)
  const [vitalsOpen, setVitalsOpen] = useState(false)
  const [careOpen, setCareOpen] = useState(false)
  const [care, setCare] = useState('')
  const [assess, setAssess] = useState<string | null>(null)
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader title="Hồ sơ bệnh nhân" />
        <EmptyMission />
      </>
    )
  const p = m.patient
  const doctor = user?.role === 'DOCTOR'
  const lead = m.unit.members.find((x) => x.role === 'DOCTOR')

  if (!p) {
    return (
      <>
        <MobileHeader
          title="Hồ sơ bệnh nhân"
          subtitle={`#${m.incident.id} · chưa gán bệnh nhân cho xe`}
        />
        <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
          <Notice tone="caution">
            {doctor
              ? 'Đánh giá tại hiện trường, rồi chọn bệnh nhân cho xe này (mỗi xe tối đa 1 bệnh nhân).'
              : `Chờ ${lead?.displayName ?? 'bác sĩ'} xác minh và gán bệnh nhân cho xe.`}
          </Notice>
          {m.order.status === 'EN_ROUTE' && (
            <Notice>Gán bệnh nhân khi xe đã tới hiện trường.</Notice>
          )}
          {m.incidentPatients.map((x) => (
            <Paper key={x.id} sx={{ p: 2 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography sx={{ flex: 1, fontSize: 15, fontWeight: 500 }}>{x.label}</Typography>
                {x.verified && <PriorityChip level={x.priority} />}
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {x.summary}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {x.unitCode
                  ? `Đã gán cho xe ${x.unitCode}`
                  : x.verified
                    ? 'Đã xác minh · chưa gán xe'
                    : 'Mô tả sơ bộ từ cuộc gọi'}
              </Typography>
            </Paper>
          ))}
          {doctor && (
            <Button
              variant="contained"
              size="large"
              startIcon={<Icon name="person_check" size={20} />}
              disabled={m.order.status !== 'ON_SCENE'}
              onClick={() => navigate('/crew/doctor/mission/patients')}
            >
              Chọn bệnh nhân cho xe
            </Button>
          )}
        </Stack>
      </>
    )
  }

  const v = p.vitals
  const log = p.vitalsLog
  return (
    <>
      <MobileHeader
        back={true}
        title={p.name ?? `${p.label} · chưa rõ danh tính`}
        subtitle={[
          p.age ? `${p.age} tuổi` : '',
          p.sex === 'M' ? 'Nam' : p.sex === 'F' ? 'Nữ' : '',
          priorityLabel[p.priority],
          doctor ? 'đã gán cho xe này' : `bệnh nhân của xe ${m.unit.plate}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      />
      <Stack spacing={1.5} sx={{ px: 2, pb: 10 }}>
        <Typography variant="caption" color="text.secondary">
          Phụ trách: {lead?.displayName}
          {doctor ? '' : ' · điều dưỡng ghi theo y lệnh'}
        </Typography>

        <Section
          title="Sinh hiệu"
          meta={
            v
              ? `${history ? `${log.length} lần ghi` : `Gần nhất lúc ${timeOf(v.at)}`}${!history && v.by ? ` · ${v.by}` : ''}`
              : undefined
          }
          action={
            log.length > 0 && (
              <Button
                size="small"
                startIcon={<Icon name={history ? 'close' : 'history'} size={18} />}
                onClick={() => setHistory((h) => !h)}
              >
                {history ? 'Đóng lịch sử' : 'Xem lịch sử'}
              </Button>
            )
          }
        >
          {!v ? (
            <Notice>Chưa có sinh hiệu. Bấm “Ghi sinh hiệu”.</Notice>
          ) : history ? (
            <VitalsHistory log={log} />
          ) : (
            <LatestVitals v={v} onEdit={() => setVitalsOpen(true)} />
          )}
          <Button
            fullWidth
            variant="outlined"
            sx={{ mt: 1.5 }}
            startIcon={<Icon name="monitor_heart" size={18} />}
            onClick={() => setVitalsOpen(true)}
          >
            Ghi sinh hiệu
          </Button>
        </Section>

        <Section title="Đánh giá ban đầu">
          <TextField
            multiline
            minRows={3}
            fullWidth
            value={assess ?? p.summary}
            onChange={(e) => setAssess(e.target.value)}
            disabled={!doctor}
            helperText={
              doctor ? 'Tóm tắt này được gửi kèm thông báo tiếp nhận.' : 'Chỉ bác sĩ sửa đánh giá.'
            }
          />
          {doctor && (
            <Button
              sx={{ mt: 1 }}
              variant="contained"
              disabled={assess === null || update.isPending}
              onClick={() =>
                update.mutate(
                  { id: p.id, summary: assess ?? p.summary },
                  { onSuccess: () => setAssess(null) },
                )
              }
            >
              Lưu đánh giá
            </Button>
          )}
        </Section>

        <Section title="Nhật ký xử trí">
          <Stack spacing={1.5}>
            {p.care.map((c) => (
              <Stack key={c.id} direction="row" spacing={1.5}>
                <Typography
                  variant="caption"
                  sx={{ color: 'primary.main', width: 36, flexShrink: 0, pt: 0.25 }}
                >
                  {timeOf(c.at)}
                </Typography>
                <Box>
                  <Typography sx={{ fontSize: 14 }}>{c.text}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {c.by}
                  </Typography>
                </Box>
              </Stack>
            ))}
            {!p.care.length && (
              <Typography variant="body2" color="text.secondary">
                Chưa có ghi nhận. Bấm “Ghi nhận” ở góc dưới.
              </Typography>
            )}
          </Stack>
        </Section>

        <Section title="Tiền sử">
          <Typography sx={{ fontSize: 15 }}>{p.history || 'Chưa ghi nhận'}</Typography>
        </Section>
      </Stack>
      <Box
        sx={{
          position: 'sticky',
          bottom: 16,
          display: 'flex',
          justifyContent: 'flex-end',
          px: 2,
          mt: -8,
          pointerEvents: 'none',
        }}
      >
        <Fab
          variant="extended"
          color="inherit"
          sx={{
            bgcolor: 'container.primary',
            color: 'container.onPrimary',
            pointerEvents: 'auto',
            borderRadius: 2,
          }}
          onClick={() => setCareOpen(true)}
        >
          <Icon name="edit_note" sx={{ mr: 1 }} />
          Ghi nhận
        </Fab>
      </Box>
      {vitalsOpen && <VitalsDialog open onClose={() => setVitalsOpen(false)} p={p} />}
      <Dialog open={careOpen} onClose={() => setCareOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Ghi nhật ký xử trí</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            multiline
            minRows={3}
            fullWidth
            sx={{ mt: 1 }}
            label="Xử trí / thuốc / thủ thuật"
            value={care}
            onChange={(e) => setCare(e.target.value)}
            helperText={doctor ? undefined : `Ghi theo y lệnh ${lead?.displayName ?? 'bác sĩ'}`}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCareOpen(false)}>Huỷ</Button>
          <Button
            variant="contained"
            disabled={!care.trim() || addCare.isPending}
            onClick={() =>
              addCare.mutate(
                { id: p.id, text: care },
                {
                  onSuccess: () => {
                    setCare('')
                    setCareOpen(false)
                  },
                },
              )
            }
          >
            Ghi nhận
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
