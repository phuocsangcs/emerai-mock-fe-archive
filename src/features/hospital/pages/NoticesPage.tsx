import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  IconButton,
  InputBase,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import type { Handover } from '@/shared/api/types'
import { caseFacts } from '@/shared/lib/caseFacts'
import { HANDOVER_STATUS, PATIENT_CONDITION } from '@/shared/lib/labels'
import { showVital, VITAL_FIELDS } from '@/shared/lib/vitals'
import { AppDialog } from '@/shared/ui/AppDialog'
import { Fields } from '@/shared/ui/Fields'
import { VitalsHistory } from '@/shared/ui/VitalsHistory'
import type { NoticeView } from '@/shared/api/views'
import { useNow } from '@/shared/api/useLastSync'
import { dateOf, timeOf } from '@/shared/lib/format'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useToast } from '@/shared/ui/toast'
import { useDisputeHandover, useNotices, useOpenNotice, useReply, useSignHandover } from '../api'

const minsTo = (iso: string, now: number) =>
  Math.max(0, Math.round((Date.parse(iso) - now) / 60_000))

function NoticeCard({
  n,
  selected,
  onClick,
  now,
}: {
  n: NoticeView
  selected: boolean
  onClick: () => void
  now: number
}) {
  const state =
    n.status === 'SENT' ? (
      <StatusChip
        label="Chưa tiếp nhận"
        tone="error"
        sx={{ bgcolor: 'error.main', color: '#fff' }}
      />
    ) : n.messages.length && n.messages.at(-1)!.from === 'HOSPITAL' ? (
      <StatusChip label="Đang hỏi đáp" tone="warning" />
    ) : (
      <StatusChip label={`Đã tiếp nhận ${timeOf(n.openedAt)}`} tone="success" />
    )
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: 'block',
        textAlign: 'left',
        width: '100%',
        p: 1.5,
        borderRadius: 1,
        border: selected ? 2 : 1,
        borderColor: selected ? 'primary.main' : 'surface.highest',
        bgcolor: selected ? 'container.primary' : 'background.paper',
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <PriorityChip level={n.priority} />
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          #{n.incidentId}
        </Typography>
        {n.handover ? (
          <StatusChip
            label={HANDOVER_STATUS[n.handover.status]}
            tone={
              n.handover.status === 'COMPLETED'
                ? 'success'
                : n.handover.status === 'DISPUTED'
                  ? 'error'
                  : 'warning'
            }
          />
        ) : (
          state
        )}
      </Stack>
      <Typography variant="body2" sx={{ fontWeight: 500, mt: 1 }}>
        {n.patientLabel}
      </Typography>
      <Stack
        direction="row"
        spacing={0.5}
        sx={{ alignItems: 'center', mt: 0.5, color: 'text.secondary' }}
      >
        <Icon name="ambulance" size={14} />
        <Typography variant="caption">
          {n.handover
            ? `Bàn giao lúc ${timeOf(n.handover.handoverAt)} · ${n.handover.doctorName}`
            : Date.parse(n.etaAt) > now
              ? `Đến trong ${minsTo(n.etaAt, now)} phút`
              : 'Xe đã đến / sắp đến'}
        </Typography>
      </Stack>
    </ButtonBase>
  )
}

function Block({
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
    <Box sx={{ pt: 2, mt: 2, borderTop: 1, borderColor: 'surface.high' }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
          {title}
        </Typography>
        {meta && (
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            {meta}
          </Typography>
        )}
        {!meta && <Box sx={{ flex: 1 }} />}
        {action}
      </Stack>
      {children}
    </Box>
  )
}

/** HANDOVER as the hospital reads it: what the crew doctor signed, then sign for it or dispute. */
function HandoverBlock({ h }: { h: Handover }) {
  const sign = useSignHandover()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const dispute = useDisputeHandover(() => setOpen(false))
  const tone = h.status === 'COMPLETED' ? 'success' : h.status === 'DISPUTED' ? 'error' : 'warning'
  return (
    <Box
      sx={{
        mt: 2,
        p: 2,
        borderRadius: 1,
        border: 1,
        borderColor: h.status === 'PENDING' ? 'warning.main' : 'surface.highest',
        bgcolor: h.status === 'PENDING' ? 'priority.p3.container' : 'background.paper',
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.25 }}>
        <Icon name="assignment_turned_in" size={20} />
        <Typography variant="subtitle2" sx={{ fontWeight: 500, flex: 1 }}>
          Bàn giao bệnh nhân
        </Typography>
        <StatusChip label={HANDOVER_STATUS[h.status]} tone={tone} />
      </Stack>
      <Fields
        items={[
          { label: 'Giờ bàn giao', value: `${timeOf(h.handoverAt)} · ${dateOf(h.handoverAt)}` },
          {
            label: 'Bác sĩ bàn giao',
            value: `${h.doctorName} · đã ký lúc ${timeOf(h.doctorSignedAt)}`,
          },
          { label: 'Tình trạng lúc bàn giao', value: PATIENT_CONDITION[h.condition] },
          { label: 'Tóm tắt bàn giao', value: h.summary },
          ...(h.note ? [{ label: 'Ghi chú khác', value: h.note }] : []),
          ...(h.status === 'COMPLETED'
            ? [
                {
                  label: 'Người ký nhận',
                  value: `${h.receivedBy ?? h.receiverName} · lúc ${timeOf(h.receivedAt)}`,
                },
              ]
            : []),
          ...(h.status === 'DISPUTED'
            ? [{ label: 'Lý do không đồng ý', value: h.disputeNote ?? '' }]
            : []),
        ]}
      />
      {h.status === 'PENDING' && (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          <Button
            variant="contained"
            startIcon={<Icon name="draw" size={18} />}
            disabled={sign.isPending}
            onClick={() => sign.mutate(h.id)}
          >
            Ký nhận bệnh nhân
          </Button>
          <Button
            variant="outlined"
            color="error"
            startIcon={<Icon name="report" size={18} />}
            onClick={() => setOpen(true)}
          >
            Không đồng ý…
          </Button>
        </Stack>
      )}
      <AppDialog
        open={open}
        onClose={() => setOpen(false)}
        icon="report"
        iconColor="error.main"
        title="Không đồng ý với bàn giao?"
        description="Ghi rõ điểm chưa khớp (tình trạng, thuốc đã dùng, giấy tờ…). Kíp xe và điều phối viên sẽ thấy ý kiến này."
        confirmLabel="Gửi ý kiến"
        confirmColor="error"
        confirmDisabled={!note.trim()}
        busy={dispute.isPending}
        onConfirm={() => dispute.mutate({ id: h.id, note })}
      >
        <TextField
          label="Lý do"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          multiline
          minRows={3}
          autoFocus
          fullWidth
        />
      </AppDialog>
    </Box>
  )
}

/**
 * H-01 detail: the whole case as the dispatcher and crew see it (case facts, patient, every vital
 * sign set, care given), the crew, the handover to sign, and the Q&A with the crew.
 */
function NoticeDetail({ n, now }: { n: NoticeView; now: number }) {
  const toast = useToast()
  const open = useOpenNotice()
  const reply = useReply()
  const [text, setText] = useState('')
  const [history, setHistory] = useState(false)
  // Opening the notice records "đã xem" the first time.
  useEffect(() => {
    if (n.status === 'SENT') open.mutate(n.id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.id, n.status])
  const v = n.vitals
  const coming = n.status === 'SENT' || n.status === 'OPENED'
  const p = n.patient
  const who = p
    ? [
        p.label,
        p.name,
        p.age ? `${p.age} tuổi` : null,
        p.sex === 'M' ? 'nam' : p.sex === 'F' ? 'nữ' : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : n.patientLabel
  const send = () => reply.mutate({ id: n.id, text }, { onSuccess: () => setText('') })
  return (
    <Paper sx={{ p: 2, height: '100%', minHeight: 0, overflow: 'auto' }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
        <PriorityChip level={n.priority} />
        <Typography variant="h6" sx={{ flex: 1 }}>
          #{n.incidentId} · {n.incidentTitle}
        </Typography>
        {coming && (
          <Box
            sx={{
              px: 1.5,
              height: 32,
              borderRadius: 1,
              bgcolor: 'primary.main',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <Icon name="timer" size={16} />
            Đến {timeOf(n.etaAt)} · còn {minsTo(n.etaAt, now)} phút
          </Box>
        )}
      </Stack>
      {n.handover && <HandoverBlock h={n.handover} />}

      <Block title="Bệnh nhân">
        <Fields
          items={[
            { label: 'Bệnh nhân', value: who },
            { label: 'Tình trạng', value: n.summary },
            { label: 'Tiền sử', value: p?.history || n.history || 'Chưa ghi nhận' },
            {
              label: 'Yêu cầu chuẩn bị',
              value: n.prepare.length ? n.prepare.join(' · ') : 'Không có yêu cầu riêng',
            },
          ]}
        />
      </Block>

      <Block
        title="Sinh hiệu"
        meta={
          v
            ? `Gần nhất lúc ${timeOf(v.at)}${v.by ? ` · ${v.by}` : ''} · ${n.vitalsLog.length} lần ghi`
            : undefined
        }
        action={
          n.vitalsLog.length > 1 && (
            <Button
              size="small"
              startIcon={<Icon name={history ? 'close' : 'history'} size={16} />}
              onClick={() => setHistory((x) => !x)}
            >
              {history ? 'Đóng lịch sử' : 'Xem lịch sử'}
            </Button>
          )
        }
      >
        {!v ? (
          <Typography variant="body2" color="text.secondary">
            Kíp chưa ghi sinh hiệu.
          </Typography>
        ) : history ? (
          <VitalsHistory log={n.vitalsLog} inset={0} />
        ) : (
          <Box
            sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 0.75 }}
          >
            {VITAL_FIELDS.map((f) => {
              const bad = f.bad(v)
              return (
                <Box
                  key={f.key}
                  sx={{ p: 1, borderRadius: 1, bgcolor: bad ? 'container.error' : 'surface.low' }}
                >
                  <Typography variant="caption">{f.label}</Typography>
                  <Typography
                    sx={{
                      fontSize: f.key === 'avpu' ? 14 : 18,
                      fontWeight: bad ? 700 : 400,
                      color: bad ? 'error.main' : undefined,
                    }}
                  >
                    {showVital(f, v)}
                    {f.unit && (
                      <Box
                        component="span"
                        sx={{ fontSize: 11, ml: 0.5, color: 'text.secondary', fontWeight: 400 }}
                      >
                        {f.unit}
                      </Box>
                    )}
                  </Typography>
                </Box>
              )
            })}
          </Box>
        )}
      </Block>

      <Block
        title="Đánh giá và xử trí của kíp"
        meta={n.care.length ? `${n.care.length} mục` : undefined}
      >
        {n.care.length ? (
          <Stack spacing={1}>
            {[...n.care]
              .sort((a, b) => a.at.localeCompare(b.at))
              .map((c) => (
                <Stack key={c.id} direction="row" spacing={1.5}>
                  <Typography variant="body2" sx={{ width: 44, flexShrink: 0, fontWeight: 500 }}>
                    {timeOf(c.at)}
                  </Typography>
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {c.text}
                    <Typography component="span" variant="caption" color="text.secondary">
                      {' '}
                      · {c.by}
                    </Typography>
                  </Typography>
                </Stack>
              ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Chưa có ghi nhận.
          </Typography>
        )}
      </Block>

      <Block title="Thông tin ca cấp cứu">
        <Fields items={caseFacts(n.incident, { caller: false })} />
      </Block>

      <Stack
        direction="row"
        spacing={1.5}
        sx={{ alignItems: 'center', p: 1.5, mt: 2, borderRadius: 1, bgcolor: 'surface.low' }}
      >
        <Icon name="ambulance" size={20} color="#2A5EA8" />
        <Typography variant="body2" sx={{ flex: 1 }}>
          Xe {n.plate} · {n.crewLead} (phụ trách) · {n.crewNurse}
        </Typography>
        <Button
          variant="outlined"
          size="small"
          startIcon={<Icon name="call" size={16} />}
          onClick={() => toast(`Đang gọi kíp xe ${n.plate} (giả lập)`, 'info')}
        >
          Gọi kíp xe
        </Button>
      </Stack>

      <Block title="Trao đổi làm rõ">
        <Stack spacing={1} sx={{ pb: 1 }}>
          {n.messages.map((m) => (
            <Box
              key={m.id}
              sx={{
                alignSelf: m.from === 'HOSPITAL' ? 'flex-end' : 'flex-start',
                maxWidth: '70%',
                p: 1.25,
                borderRadius: 1,
                bgcolor: m.from === 'HOSPITAL' ? 'container.primary' : 'surface.high',
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {m.author} · {timeOf(m.at)}
              </Typography>
              <Typography variant="body2">{m.text}</Typography>
            </Box>
          ))}
          {!n.messages.length && (
            <Typography variant="body2" color="text.secondary">
              Chưa có trao đổi. Hỏi kíp xe nếu cần làm rõ (thuốc đang dùng, đường thở, dị ứng…).
            </Typography>
          )}
        </Stack>
        {coming && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                flex: 1,
                border: 1,
                borderColor: 'outline.main',
                borderRadius: 1,
                px: 1.5,
                py: 1,
              }}
            >
              <InputBase
                fullWidth
                placeholder="Gửi câu hỏi tới kíp xe"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && text.trim() && send()}
              />
            </Box>
            <IconButton
              aria-label="Gửi"
              disabled={!text.trim() || reply.isPending}
              onClick={send}
              sx={{ bgcolor: 'container.primary' }}
            >
              <Icon name="send" />
            </IconButton>
          </Stack>
        )}
      </Block>
    </Paper>
  )
}

type F = 'coming' | 'sign' | 'handed' | 'withdrawn'

/** H-01: pre-arrival notices addressed to this hospital, with clarification Q&A. */
export function NoticesPage() {
  const { noticeId } = useParams()
  const navigate = useNavigate()
  const { data = [], isLoading } = useNotices()
  const now = useNow(5000)
  const [f, setF] = useState<F>('coming')
  const coming = useMemo(
    () => data.filter((n) => n.status === 'SENT' || n.status === 'OPENED'),
    [data],
  )
  const toSign = data.filter((n) => n.handover && n.handover.status !== 'COMPLETED')
  const withdrawn = data.filter((n) => n.status === 'WITHDRAWN')
  const list = f === 'coming' ? coming : f === 'sign' ? toSign : f === 'withdrawn' ? withdrawn : []
  const selected = data.find((n) => n.id === noticeId) ?? list[0]
  const unopened = coming.filter((n) => n.status === 'SENT').length
  if (isLoading) return <CircularProgress />
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '320px minmax(0, 1fr)',
        gap: 2,
        flex: 1,
        minHeight: 0,
      }}
    >
      <Stack spacing={1.5} sx={{ minHeight: 0 }}>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Typography variant="h5" component="h1" sx={{ flex: 1 }}>
            Thông báo tiếp nhận
          </Typography>
          {unopened > 0 && <StatusChip label={`${unopened} chưa tiếp nhận`} tone="error" />}
        </Stack>
        {withdrawn.slice(0, 1).map((n) => (
          <Notice key={n.id} tone="error" icon="cancel">
            Thông báo #{n.incidentId} đã bị rút lúc {timeOf(n.withdrawnAt)}:{' '}
            {n.withdrawReason?.toLowerCase()}. Ngừng chuẩn bị cho bệnh nhân này.
          </Notice>
        ))}
        <FilterChips
          size="small"
          value={f}
          onChange={(k) => (k === 'handed' ? navigate('/hospital/history') : setF(k))}
          options={[
            { key: 'coming', label: 'Đang đến', count: coming.length },
            { key: 'sign', label: 'Chờ ký nhận', count: toSign.length },
            { key: 'handed', label: 'Đã bàn giao' },
            { key: 'withdrawn', label: 'Đã rút', count: withdrawn.length },
          ]}
        />
        <Stack spacing={1} sx={{ overflow: 'auto' }}>
          {list.map((n) => (
            <NoticeCard
              key={n.id}
              n={n}
              now={now}
              selected={n.id === selected?.id}
              onClick={() => navigate(`/hospital/notifications/${n.id}`)}
            />
          ))}
          {!list.length && (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              Không có thông báo.
            </Typography>
          )}
        </Stack>
      </Stack>
      {selected ? (
        <NoticeDetail key={selected.id} n={selected} now={now} />
      ) : (
        <Paper sx={{ display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
          <Stack spacing={1} sx={{ alignItems: 'center' }}>
            <Icon name="inbox" size={40} />
            <Typography variant="body2">
              Chưa có xe nào báo đến. Thông báo mới sẽ hiện ở đây.
            </Typography>
          </Stack>
        </Paper>
      )}
    </Box>
  )
}
