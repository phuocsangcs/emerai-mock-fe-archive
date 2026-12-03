import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, Button, ButtonBase, CircularProgress, Drawer, IconButton, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import type { HospitalOption, MissionView } from '@/shared/api/views'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { ago, km, timeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useToast } from '@/shared/ui/toast'
import { complaintName } from '@/shared/lib/triage'
import { useChooseHospital, useHospitalOptions, useMission, useSendMessage } from '../api'
import { EmptyMission, Field } from '../components/CrewParts'

const LOAD_BAR = { NORMAL: [35, 'success', 'Tải thấp'], BUSY: [60, 'success', 'Tải vừa'], OVERLOADED: [92, 'error', 'Quá tải'], SUSPENDED: [100, 'error', 'Tạm ngưng'] } as const

function OptionCard({ h, selected, onClick, readOnly }: { h: HospitalOption; selected: boolean; onClick: () => void; readOnly?: boolean }) {
  const [pct, color, label] = h.load ? LOAD_BAR[h.load] : ([30, 'warning', 'Chưa báo'] as const)
  return (
    <ButtonBase disabled={readOnly && !selected} onClick={onClick} sx={{ display: 'block', textAlign: 'left', width: '100%', p: 1.75, borderRadius: 1, border: selected ? 2 : 1, borderColor: selected ? 'tertiary.main' : 'surface.highest', bgcolor: selected ? 'tertiary.container' : 'background.paper', '&.Mui-disabled': { opacity: 1 } }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
        <Icon name={selected ? 'radio_button_checked' : 'radio_button_unchecked'} size={22} color={selected ? '#006A60' : '#74777F'} />
        <Typography sx={{ flex: 1, fontSize: 16, fontWeight: 500 }}>{h.name}</Typography>
        <Box sx={{ px: 1, py: 0.25, borderRadius: 1, bgcolor: '#fff', fontWeight: 600, color: 'tertiary.main' }}>{h.score}</Box>
      </Stack>
      <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', mt: 1 }}>
        {h.matched.map((c) => (
          <StatusChip key={c} label={c} tone="neutral" sx={{ bgcolor: '#fff', border: 1, borderColor: 'divider' }} />
        ))}
        {h.missing.map((c) => (
          <StatusChip key={c} label={`Thiếu: ${c}`} tone="error" />
        ))}
        {h.stale && <StatusChip label="Dữ liệu cũ" tone="caution" />}
      </Stack>
      <Stack direction="row" sx={{ mt: 1.25, alignItems: 'center', fontSize: 12.5 }} spacing={0.75}>
        <Icon name="route" size={16} />
        <span style={{ flex: 1 }}>
          {km(h.distanceKm)} · {h.etaMinutes}′
        </span>
        <Icon name="bed" size={16} />
        <Box component="span" sx={{ color: h.icuBeds?.available ? 'text.primary' : 'error.main' }}>
          {h.icuBeds?.available ?? 0} giường hồi sức
        </Box>
      </Stack>
      <Stack direction="row" sx={{ mt: 1, alignItems: 'center' }} spacing={1}>
        <Typography variant="caption" color="text.secondary" sx={{ width: 50 }}>
          Mức tải
        </Typography>
        <LinearProgress variant="determinate" value={pct} color={color} sx={{ flex: 1, height: 4, borderRadius: 2 }} />
        <Typography variant="caption" sx={{ width: 64, color: color === 'error' ? 'error.main' : 'text.primary' }}>
          {label}
        </Typography>
      </Stack>
      <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', fontSize: 12.5 }}>
        <Icon name="call" size={16} />
        <span>Đường dây cấp cứu: {h.hotline}</span>
      </Stack>
    </ButtonBase>
  )
}

function ChooseView({ m, nurse, onDone }: { m: MissionView; nurse: boolean; onDone: () => void }) {
  const { data, isLoading } = useHospitalOptions(true)
  const [pick, setPick] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)
  const choose = useChooseHospital(onDone)
  const lead = m.unit.members.find((x) => x.role === 'DOCTOR')
  const current = m.hospital?.id
  const selected = data?.find((h) => h.id === (pick ?? data[0]?.id))
  const readOnly = nurse && !!current
  const p = m.patient
  return (
    <>
      <MobileHeader
        back={true}
        title={nurse ? 'Thông báo tiếp nhận trước' : current ? 'Đổi bệnh viện tiếp nhận' : 'Chọn bệnh viện tiếp nhận'}
        subtitle={nurse ? `${lead?.displayName ?? 'bác sĩ'} ${current ? `đã chọn ${m.hospital?.name}` : 'chưa chọn bệnh viện'}` : complaintName(m.incident.complaintCode) || m.incident.title}
      />
      <Stack spacing={1.25} sx={{ px: 2, pb: 2 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }}>
          <Icon name={nurse ? 'visibility' : 'sync'} size={16} />
          <Typography variant="caption">{nurse ? 'Chỉ xem gợi ý · bác sĩ chọn hoặc đổi bệnh viện' : 'Gợi ý cập nhật liên tục · xếp theo phù hợp'}</Typography>
        </Stack>
        {!p && <Notice tone="caution">Chưa có bệnh nhân gán cho xe. Bác sĩ cần xác minh và gán bệnh nhân trước khi gửi thông báo.</Notice>}
        {isLoading && <CircularProgress sx={{ mx: 'auto' }} />}
        {data?.map((h) => (
          <OptionCard key={h.id} h={h} selected={h.id === selected?.id} readOnly={readOnly} onClick={() => setPick(h.id)} />
        ))}
        {selected && !readOnly && (
          <Button variant="contained" size="large" sx={{ position: 'sticky', bottom: 8 }} disabled={!p || selected.id === current} onClick={() => setSheet(true)}>
            {selected.id === current ? 'Đang là bệnh viện tiếp nhận' : `Tiếp tục với ${selected.name}`}
          </Button>
        )}
        {readOnly && <Notice tone="caution">Chỉ bác sĩ được đổi bệnh viện. Khi điểm đến đổi, bạn nhận thông báo và màn hình cập nhật.</Notice>}
      </Stack>
      <Drawer anchor="bottom" open={sheet} onClose={() => setSheet(false)} slotProps={{ paper: { sx: { maxWidth: 430, mx: 'auto', borderTopLeftRadius: 16, borderTopRightRadius: 16, p: 2, pb: 3 } } }}>
        {selected && (
          <>
            <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: 'outline.main', mx: 'auto', mb: 2 }} />
            <Typography sx={{ fontSize: 18, mb: 1.5 }}>{current ? `Đổi sang ${selected.name}` : `Gửi thông báo tiếp nhận trước tới ${selected.name}`}</Typography>
            <Paper sx={{ p: 1.5, bgcolor: 'surface.low' }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: '90px 1fr', rowGap: 1, columnGap: 1.5, fontSize: 13 }}>
                <span>Đánh giá ban đầu</span>
                <span>{p?.summary ?? '—'}</span>
                <span>Sinh hiệu</span>
                <span>{p?.vitals ? `Huyết áp ${p.vitals.bp}, mạch ${p.vitals.pulse}, SpO₂ ${p.vitals.spo2}%, nhịp thở ${p.vitals.rr} · lúc ${timeOf(p.vitals.at)}` : 'Chưa ghi'}</span>
                <span>Đã xử trí</span>
                <span>{p?.care.length ? p.care.map((c) => c.text).join('; ') : 'Chưa ghi'}</span>
                <span>Ưu tiên</span>
                <span>
                  {p?.priority ?? m.incident.priority} · cần {selected.matched.join(', ') || 'cấp cứu'}
                </span>
                <span>Dự kiến đến</span>
                <span>
                  {timeOf(new Date(Date.now() + selected.etaMinutes * 60_000).toISOString())} ({selected.etaMinutes} phút)
                </span>
                <span>Đường dây cấp cứu</span>
                <span>{selected.hotline}</span>
              </Box>
            </Paper>
            {current && <Notice tone="caution" sx={{ mt: 1.5 }}>Khi đổi: tài xế nhận đích mới, {m.hospital?.name} nhận thông báo rút, {selected.name} nhận thông báo cập nhật.</Notice>}
            <Button fullWidth variant="contained" size="large" sx={{ mt: 2 }} startIcon={<Icon name="send" size={18} />} disabled={choose.isPending} onClick={() => choose.mutate({ orderId: m.order.id, hospitalId: selected.id })}>
              {nurse ? `Gửi thay ${lead?.displayName ?? 'bác sĩ'}` : current ? 'Đổi và gửi thông báo' : 'Gửi thông báo tiếp nhận'}
            </Button>
          </>
        )}
      </Drawer>
    </>
  )
}

function TrackView({ m, nurse, onChange }: { m: MissionView; nurse: boolean; onChange: () => void }) {
  const toast = useToast()
  const [text, setText] = useState('')
  const send = useSendMessage()
  const n = m.notice!
  const lead = m.unit.members.find((x) => x.role === 'DOCTOR')
  const etaMin = Math.max(0, Math.round((Date.parse(n.etaAt) - Date.now()) / 60_000))
  const status = `${nurse && n.sentBy.includes(m.unit.members.find((x) => x.role === 'NURSE')?.name ?? '§') ? 'Bạn đã gửi' : 'Đã gửi'} ${timeOf(n.sentAt)} · ${n.openedAt ? `bệnh viện đã tiếp nhận ${timeOf(n.openedAt)}` : 'bệnh viện chưa tiếp nhận'}`
  return (
    <>
      <MobileHeader back={true} title="Bệnh viện tiếp nhận" subtitle={`${m.hospital?.name} · ${m.hospital?.gate}`} />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: n.openedAt ? 'success.main' : 'text.secondary' }}>
          <Icon name={n.openedAt ? 'check_circle' : 'schedule'} size={16} />
          <Typography variant="caption">Thông báo {status.charAt(0).toLowerCase() + status.slice(1)}</Typography>
        </Stack>
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start', mb: 1.5 }}>
            <PriorityChip level={m.patient?.priority ?? m.incident.priority} />
            <Typography sx={{ fontSize: 16, fontWeight: 500 }}>{m.patient?.summary}</Typography>
          </Stack>
          <Stack spacing={1.25}>
            <Field label={nurse ? `Điểm đến (${lead?.displayName ?? 'bác sĩ'} chọn)` : 'Điểm đến hiện tại'}>
              {m.hospital?.name} · {m.hospital?.gate}
            </Field>
            <Field label="Thông báo tiếp nhận">{status}</Field>
            <Field label="Đánh giá ban đầu">{m.patient?.summary ?? '—'}</Field>
            <Field label="Đường dây cấp cứu">
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <span>{m.hospital?.hotline}</span>
                <Button size="small" startIcon={<Icon name="call" size={16} />} onClick={() => toast(`Đang gọi ${m.hospital?.name} · ${m.hospital?.hotline} (giả lập)`, 'info')}>
                  Gọi
                </Button>
              </Stack>
            </Field>
            <Field label="Dự kiến đến">{m.order.status === 'AT_HOSPITAL' ? `Đã đến ${timeOf(m.order.atHospitalAt)}` : m.geofence ? 'Xe đã tới cổng · xác nhận đến ở màn Nhiệm vụ' : `${timeOf(n.etaAt)} · còn ${m.order.remainingMin ?? etaMin} phút`}</Field>
          </Stack>
        </Paper>
        <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
          Hỏi đáp với bệnh viện
        </Typography>
        <Stack spacing={1.25}>
          {n.messages.map((msg) => (
            <Stack key={msg.id} direction="row" spacing={1.5}>
              <Typography variant="caption" sx={{ color: 'primary.main', width: 36, flexShrink: 0, pt: 0.25 }}>
                {timeOf(msg.at)}
              </Typography>
              <Box>
                <Typography sx={{ fontSize: 14 }}>{msg.text}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {msg.author}
                </Typography>
              </Box>
            </Stack>
          ))}
          {!n.messages.length && (
            <Typography variant="body2" color="text.secondary">
              Chưa có trao đổi. Bệnh viện có thể hỏi thêm về bệnh nhân tại đây.
            </Typography>
          )}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <TextField fullWidth size="medium" label={nurse ? `Trả lời theo y lệnh ${lead?.displayName ?? 'bác sĩ'}` : 'Trả lời bệnh viện'} placeholder="Nhập câu trả lời…" value={text} onChange={(e) => setText(e.target.value)} />
          <IconButton
            color="primary"
            aria-label="Gửi"
            disabled={!text.trim() || send.isPending}
            onClick={() =>
              send.mutate(
                { noticeId: n.id, text },
                { onSuccess: () => setText('') },
              )
            }
          >
            <Icon name="send" />
          </IconButton>
        </Stack>
        {!nurse && m.order.status === 'TRANSPORTING' && (
          <Button variant="outlined" size="large" startIcon={<Icon name="swap_horiz" size={18} />} onClick={onChange}>
            Đổi bệnh viện tiếp nhận
          </Button>
        )}
        <Notice tone="caution">{nurse ? 'Chỉ bác sĩ được đổi bệnh viện. Khi điểm đến đổi, bạn nhận thông báo và màn hình cập nhật.' : 'Khi đổi: tài xế nhận đích mới, bệnh viện cũ nhận thông báo rút, bệnh viện mới nhận thông báo cập nhật.'}</Notice>
        <Typography variant="caption" color="text.secondary">
          Cập nhật {ago(new Date().toISOString())}
        </Typography>
      </Stack>
    </>
  )
}

/** CD-03/CD-04 (doctor) and CN-03/CN-04 (nurse): choose, notify and follow the receiving hospital. */
export function ReceivingHospitalPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  const [changing, setChanging] = useState(false)
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader title="Bệnh viện tiếp nhận" />
        <EmptyMission />
      </>
    )
  const nurse = user?.role === 'NURSE'
  if (m.order.status === 'EN_ROUTE' || m.order.status === 'SENT')
    return (
      <>
        <MobileHeader title="Bệnh viện tiếp nhận" subtitle={`#${m.incident.id}`} />
        <Box sx={{ px: 2 }}>
          <Notice>Chọn bệnh viện sau khi tới hiện trường và đánh giá bệnh nhân.</Notice>
        </Box>
      </>
    )
  if (m.notice && !changing) return <TrackView m={m} nurse={nurse} onChange={() => setChanging(true)} />
  return (
    <ChooseView
      m={m}
      nurse={nurse}
      onDone={() => {
        setChanging(false)
        navigate(nurse ? '/crew/nurse/mission/hospital' : '/crew/doctor/mission/hospital', { replace: true })
      }}
    />
  )
}
