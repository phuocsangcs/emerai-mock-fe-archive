import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  ListSubheader,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { api, useAction } from '@/shared/api/hooks'
import type { Breathing, Incident, LatLng, Priority, YesNoUnknown } from '@/shared/api/types'
import type { CallView, Extraction, ExtractionField } from '@/shared/api/views'
import { elapsed, formatPhone, timeOf } from '@/shared/lib/format'
import {
  belowFloor,
  BREATHING_LABEL,
  COMPLAINTS,
  computeTriage,
  criteriaFor,
  criterion,
  PRIORITIES,
  YES_NO_LABEL,
} from '@/shared/lib/triage'
import { AppDialog } from '@/shared/ui/AppDialog'
import { Icon } from '@/shared/ui/Icon'
import { MapView } from '@/shared/ui/MapView'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip, priorityLabel } from '@/shared/ui/PriorityChip'
import { useToast } from '@/shared/ui/toast'
import { useCall, useDispatch, useIncident, useUnitOptions } from '../api'
import { AiText, FieldLine, FormRow, Pills, RowLabel } from '../components/AiInputs'
import { OrderCard } from '../components/OrderCard'
import { UnitPicker } from '../components/UnitPicker'

type Field = ExtractionField | 'callerPhone' | 'note'
type Form = Record<Field, string>

/** Whole map, shown before the incident has a point. */
const CITY: LatLng[] = [
  { lat: 10.715, lng: 106.595 },
  { lat: 10.855, lng: 106.755 },
]
const EMPTY: Form = {
  callerName: '',
  callerPhone: '',
  callerRelation: '',
  location: '',
  hazards: '',
  reason: '',
  complaint: '',
  breathing: '',
  conscious: '',
  bleeding: '',
  symptoms: '',
  patients: '',
  criteria: '',
  note: '',
}
/** Free-text answers: the AI text waits for accept / edit / reject. */
const LONG: Field[] = ['location', 'hazards', 'symptoms']
/**
 * Structured answers: the AI value is applied directly, the dispatcher changes it if needed.
 * "reason" (the caller's own words) is hidden on screen for now and goes into the case as heard.
 */
const AUTO: Field[] = [
  'reason',
  'callerName',
  'callerRelation',
  'complaint',
  'breathing',
  'conscious',
  'bleeding',
  'patients',
  'criteria',
]
type Decision = 'accepted' | 'edited' | 'rejected'

const CALL_KEY = 'emerai.activeCall'
const ABANDON = [
  'Người gọi cúp máy trước khi cung cấp thông tin',
  'Gọi nhầm số / không cần cấp cứu',
  'Tư vấn qua điện thoại, không cần điều xe',
  'Cuộc gọi giả / quấy rối',
]

const BREATHING_OPTIONS = (Object.keys(BREATHING_LABEL) as Breathing[]).map((v) => ({
  value: v,
  label: BREATHING_LABEL[v],
}))
const YES_NO_OPTIONS = (Object.keys(YES_NO_LABEL) as YesNoUnknown[]).map((v) => ({
  value: v,
  label: YES_NO_LABEL[v],
}))
const COMPLAINT_OPTIONS = COMPLAINTS.map((c) => ({ value: c.code, label: c.name }))

const codes = (v: string) => v.split(/\s*,\s*/).filter(Boolean)
const same = (f: Field, a: string, b: string) =>
  f === 'criteria'
    ? [...codes(a)].sort().join() === [...codes(b)].sort().join()
    : a.trim() === b.trim()

/** Criteria that follow from the basic answers (GEN-01/02/03), so the case records why it is critical. */
function derivedCriteria(form: Form) {
  return [
    form.conscious === 'NO' && 'GEN-01',
    (form.breathing === 'NOT_BREATHING' || form.breathing === 'ABNORMAL') && 'GEN-02',
    form.bleeding === 'YES' && 'GEN-03',
  ].filter(Boolean) as string[]
}

function Waveform() {
  return (
    <Stack direction="row" spacing={0.3} sx={{ alignItems: 'center', height: 20 }} aria-hidden>
      {Array.from({ length: 12 }, (_, i) => (
        <Box
          key={i}
          sx={{
            width: 2.5,
            borderRadius: 1,
            bgcolor: 'error.main',
            height: 6,
            animation: `emerai-wave 0.9s ${i * 0.07}s ease-in-out infinite alternate`,
            '@keyframes emerai-wave': { to: { height: 18 } },
          }}
        />
      ))}
    </Stack>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Box>
  )
}

/**
 * D-02: live call. The dispatcher talks with the caller while the AI listens. Structured answers
 * (choices, complaint, counts) take the AI value directly; free-text answers wait for accept / edit /
 * reject. With the address and the three basic questions (breathing, conscious, severe bleeding) the
 * level is suggested and pre-selected; "Lưu và tạo ca" then creates the case without leaving the
 * call: recording and AI go on, every later change is saved into the case, and units can be
 * dispatched from the right panel.
 */
export function CallIntakePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [callId, setCallId] = useState<string | null>(() => sessionStorage.getItem(CALL_KEY))
  const call = useCall(callId)
  const c = call.data
  const [form, setForm] = useState<Form>(EMPTY)
  const [decided, setDecided] = useState<Record<string, Decision>>({})
  /** Structured fields the dispatcher changed: later AI values no longer overwrite them. */
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  /** Level picked by the dispatcher; null follows the suggestion. */
  const [picked, setPicked] = useState<Priority | null>(null)
  const [reason, setReason] = useState('')
  /** Incident location picked on the map; wins over the address the AI geocoded. */
  const [pin, setPin] = useState<LatLng | null>(null)
  const [linkRecord, setLinkRecord] = useState(false)
  const [dupDismissed, setDupDismissed] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
  const [abandonReason, setAbandonReason] = useState('')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const refs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const started = useRef(false)
  const saved = useRef<string | null>(null)
  const caseId = c?.incidentId ?? null
  const existing = useIncident(caseId && !hydrated ? caseId : undefined)

  // Start a call session when the page opens (the telephony hook in production).
  useEffect(() => {
    if (callId || started.current) return
    started.current = true
    api.post<CallView>('/calls').then((v) => {
      sessionStorage.setItem(CALL_KEY, v.id)
      setCallId(v.id)
    })
  }, [callId])

  // The phone number comes from the line itself, not from the AI.
  useEffect(() => {
    if (c?.callerPhone)
      setForm((f) => (f.callerPhone ? f : { ...f, callerPhone: formatPhone(c.callerPhone) }))
  }, [c?.callerPhone])

  // After a reload during a call that already has a case, start from what the case holds.
  useEffect(() => {
    const i = existing.data?.incident
    if (!i || hydrated) return
    setForm(fromIncident(i))
    setPicked(i.priority)
    setReason(i.priorityOverrideReason ?? '')
    setPin(i.location)
    setTouched(Object.fromEntries(AUTO.map((f) => [f, true])))
    setHydrated(true)
  }, [existing.data, hydrated])

  // Latest suggestion per field; a later one replaces an earlier one.
  const latest = useMemo(() => {
    const m: Partial<Record<Field, Extraction>> = {}
    for (const e of c?.extractions ?? []) m[e.field] = e
    return m
  }, [c?.extractions])
  const valueOf = (e: Extraction) =>
    e.field === 'location' ? (c?.geocoded?.address ?? e.value) : e.value

  // Structured answers: apply what the AI heard, unless the dispatcher already changed the field.
  useEffect(() => {
    const fresh = AUTO.map((f) => latest[f]).filter((e): e is Extraction => !!e && !decided[e.id])
    if (!fresh.length) return
    setDecided((d) => ({
      ...d,
      ...Object.fromEntries(fresh.map((e) => [e.id, touched[e.field] ? 'rejected' : 'accepted'])),
    }))
    setForm((f) => ({
      ...f,
      ...Object.fromEntries(fresh.filter((e) => !touched[e.field]).map((e) => [e.field, e.value])),
    }))
  }, [latest, decided, touched])

  const pending = (f: Field): string | null => {
    const e = latest[f]
    if (!e || !LONG.includes(f) || decided[e.id] || same(f, form[f], valueOf(e))) return null
    return valueOf(e)
  }
  const decide = (e: Extraction, d: Decision) => setDecided((x) => ({ ...x, [e.id]: d }))
  const set = (f: Field) => (v: string) => setForm((x) => ({ ...x, [f]: v }))
  /** Direct answer by the dispatcher on a structured field. */
  const answer = (f: Field) => (v: string) => {
    setTouched((t) => ({ ...t, [f]: true }))
    set(f)(v)
  }
  const aiOwned = (f: Field) => !!latest[f] && !touched[f] && same(f, form[f], latest[f]!.value)
  const long = (f: Field, label: string, multiline?: boolean) => (
    <AiText
      label={label}
      value={form[f]}
      onChange={set(f)}
      suggestion={pending(f)}
      multiline={multiline}
      fit
      inputRef={(el: HTMLInputElement | null) => {
        refs.current[f] = el
      }}
      onAccept={() => {
        set(f)(valueOf(latest[f]!))
        decide(latest[f]!, 'accepted')
      }}
      onDraft={(v) => {
        // Typing into the AI text edits it straight away; the field is then the dispatcher's.
        set(f)(v)
        decide(latest[f]!, 'edited')
      }}
      onReject={() => decide(latest[f]!, 'rejected')}
    />
  )
  const short = (f: Field, label: string, options?: { value: string; label: string }[]) => (
    <AiText label={label} value={form[f]} onChange={answer(f)} options={options} ai={aiOwned(f)} />
  )
  const choice = (f: Field, label: string, options: { value: string; label: string }[]) => (
    <FormRow label={label} required>
      <Pills
        label={label}
        options={options}
        value={form[f]}
        onChange={answer(f)}
        mark={aiOwned(f) ? form[f] : null}
      />
    </FormRow>
  )
  const pills = (f: Field, label: string, options: { value: string; label: string }[]) => (
    <Pills
      label={label}
      options={options}
      value={form[f]}
      onChange={answer(f)}
      mark={aiOwned(f) ? form[f] : null}
    />
  )
  const row = (label: string, control: ReactNode, required?: boolean) => (
    <FormRow label={label} required={required}>
      {control}
    </FormRow>
  )

  // ---------- Triage ----------
  const criteria = [...new Set([...derivedCriteria(form), ...codes(form.criteria)])]
  const tri = computeTriage({
    address: form.location,
    complaint: form.complaint || null,
    breathing: (form.breathing || null) as Breathing | null,
    conscious: (form.conscious || null) as YesNoUnknown | null,
    bleeding: (form.bleeding || null) as YesNoUnknown | null,
    criteria: codes(form.criteria),
  })
  const level: Priority | null = tri.ready ? (picked ?? tri.priority) : null
  const needsReason = !!level && tri.ready && belowFloor(level, tri.floor)
  const ready = !!level && (!needsReason || !!reason.trim())

  const payload = {
    callerName: form.callerName,
    callerPhone: form.callerPhone,
    callerRelation: form.callerRelation,
    reason: form.reason,
    symptoms: form.symptoms,
    hazards: form.hazards,
    address: form.location,
    location:
      pin ??
      (c?.geocoded && form.location === c.geocoded.address ? c.geocoded.location : undefined),
    complaintCode: form.complaint || null,
    breathing: form.breathing || null,
    conscious: form.conscious || null,
    severeBleeding: form.bleeding || null,
    criteria,
    estimatedPatients: Number(form.patients) || 1,
    priority: level ?? undefined,
    priorityOverrideReason: needsReason ? reason : null,
    note: form.note,
  }
  const key = JSON.stringify(payload)

  const create = useAction(
    () =>
      api.post<{ id: string }>('/incidents', {
        callId,
        ...payload,
        patientName: linkRecord ? c?.matchedRecord?.name : undefined,
        patientAge: linkRecord ? c?.matchedRecord?.age : undefined,
      }),
    {
      invalidate: [['call', callId], ['dashboard']],
      success: (r) => `Đã tạo ca #${r.id}. Cuộc gọi vẫn tiếp tục, mọi thay đổi được lưu vào ca.`,
      onSuccess: () => {
        saved.current = key
        setSavedAt(Date.now())
      },
    },
  )

  // Once the case exists, changes go into it: "Lưu thay đổi" saves at once, and anything left
  // unsaved is saved automatically after 2 seconds without typing. Each save shows a toast.
  const [saving, setSaving] = useState(false)
  const dirty = !!caseId && hydrated && saved.current !== null && saved.current !== key
  const save = (auto: boolean) => {
    if (!caseId) return
    const body = key
    setSaving(true)
    api
      .patch(`/incidents/${caseId}`, JSON.parse(body))
      .then(() => {
        saved.current = body
        setSavedAt(Date.now())
        toast(
          auto ? `Đã tự động lưu thay đổi vào ca #${caseId}` : `Đã lưu thay đổi vào ca #${caseId}`,
        )
      })
      .catch((e) =>
        toast(e instanceof Error ? e.message : 'Không lưu được thay đổi vào ca', 'error'),
      )
      .finally(() => setSaving(false))
  }
  useEffect(() => {
    if (!caseId || !ready || !hydrated) return
    if (saved.current === null) saved.current = key
    if (saved.current === key) return
    const t = window.setTimeout(() => save(true), 2000)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId, ready, hydrated, key])

  // ---------- Call actions ----------
  const finish = () => sessionStorage.removeItem(CALL_KEY)
  const reset = () => {
    finish()
    setForm(EMPTY)
    setDecided({})
    setTouched({})
    setPicked(null)
    setReason('')
    setLinkRecord(false)
    setDupDismissed(false)
    setSavedAt(null)
    setHydrated(false)
    saved.current = null
    started.current = false
    setCallId(null)
  }
  const link = useAction(
    (incidentId: string) => api.post<{ id: string }>(`/incidents/${incidentId}/calls`, { callId }),
    {
      success: (r) => `Đã gắn cuộc gọi vào #${r.id}`,
      onSuccess: (r) => {
        finish()
        navigate(`/dispatch/incidents/${r.id}`)
      },
    },
  )
  const end = useAction(() => api.post(`/calls/${callId}/end`), {
    invalidate: [['call', callId], ['incident']],
    success: 'Đã kết thúc cuộc gọi',
  })
  const abandon = useAction(() => api.post(`/calls/${callId}/abandon`, { reason: abandonReason }), {
    success: 'Đã kết thúc cuộc gọi, không tạo ca',
    onSuccess: () => {
      finish()
      navigate('/dispatch')
    },
  })

  if (!c) return <CircularProgress sx={{ m: 'auto' }} />
  const recording = !c.endedAt

  // ---------- Level ----------
  const levelBlock = (
    <>
      <FormRow label="Mức ưu tiên" required>
        {!tri.ready ? (
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: '40px' }}>
            Chờ {tri.missing.join(', ')}
          </Typography>
        ) : (
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pills
              label="Mức ưu tiên"
              value={level ?? ''}
              onChange={(v) => setPicked(v === tri.priority ? null : (v as Priority))}
              mark={tri.priority}
              options={PRIORITIES.map((p) => ({
                value: p,
                label: (
                  <>
                    <b>{p}</b> {priorityLabel[p]}
                  </>
                ),
                hint: p === tri.priority ? `Đề xuất · ${tri.basis.join(' · ')}` : undefined,
              }))}
            />
            {level === 'P4' && (
              <Typography variant="caption" color="text.secondary">
                Không xuất xe
              </Typography>
            )}
          </Stack>
        )}
      </FormRow>
      {needsReason &&
        row(
          'Lý do hạ mức',
          <TextField
            size="small"
            fullWidth
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={!reason.trim()}
            slotProps={{
              htmlInput: { 'aria-label': `Lý do hạ mức, thấp hơn mức sàn ${tri.floor}` },
            }}
            sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#fff' } }}
          />,
          true,
        )}
    </>
  )

  // ---------- Criteria ----------
  const chosen = codes(form.criteria)
  const derived = derivedCriteria(form)
  const criteriaBlock = (
    <FormRow label="Tiêu chí">
      <Stack
        direction="row"
        sx={{ gap: 0.5, flexWrap: 'wrap', alignItems: 'center', minHeight: 40 }}
      >
        {derived.map((k) => (
          <Chip
            key={k}
            size="small"
            label={`${criterion(k)!.floor} · ${criterion(k)!.text}`}
            sx={{ bgcolor: 'surface.high', maxWidth: '100%' }}
          />
        ))}
        {chosen
          .filter((k) => !derived.includes(k))
          .sort((x, y) => (criterion(x)?.floor ?? 'P9').localeCompare(criterion(y)?.floor ?? 'P9'))
          .map((k) => (
            <Chip
              key={k}
              size="small"
              label={`${criterion(k)?.floor ?? ''} · ${criterion(k)?.text ?? k}`}
              onDelete={() => answer('criteria')(chosen.filter((x) => x !== k).join(','))}
              sx={{ maxWidth: '100%' }}
            />
          ))}
        <TextField
          select
          size="small"
          value=""
          onChange={(e) => answer('criteria')([...chosen, e.target.value].join(','))}
          slotProps={{
            htmlInput: { 'aria-label': 'Thêm tiêu chí' },
            select: {
              displayEmpty: true,
              renderValue: () => (
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  Thêm tiêu chí
                </Box>
              ),
            },
          }}
          sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { bgcolor: '#fff' } }}
        >
          {/* Grouped by the level each criterion sets as a floor, most urgent first. */}
          {PRIORITIES.flatMap((p) => {
            const group = criteriaFor(form.complaint || null).filter(
              (k) => k.floor === p && !chosen.includes(k.code) && !derived.includes(k.code),
            )
            return group.length
              ? [
                  <ListSubheader key={p} sx={{ lineHeight: '32px', fontWeight: 600 }}>
                    {p} · {priorityLabel[p]}
                  </ListSubheader>,
                  ...group.map((k) => (
                    <MenuItem
                      key={k.code}
                      value={k.code}
                      sx={{ whiteSpace: 'normal', maxWidth: 520, pl: 3 }}
                    >
                      {k.text}
                    </MenuItem>
                  )),
                ]
              : []
          })}
        </TextField>
      </Stack>
    </FormRow>
  )

  // What "Lưu và tạo ca" waits for, shown as a checklist next to the button.
  const checklist = [
    { label: 'Địa chỉ', done: !!form.location.trim() },
    { label: 'Thở', done: !!form.breathing },
    { label: 'Còn tỉnh', done: !!form.conscious },
    { label: 'Chảy máu nặng', done: !!form.bleeding },
    { label: 'Mức ưu tiên', done: !!level },
    ...(needsReason ? [{ label: 'Lý do hạ mức', done: !!reason.trim() }] : []),
  ]
  const mapped = !!c.geocoded && form.location === c.geocoded.address

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 380px',
        gap: 2,
        flex: 1,
        minHeight: 0,
      }}
    >
      <Stack sx={{ minHeight: 0 }}>
        <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5, gap: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h5" component="h1">
              {caseId ? `Cuộc gọi · ca #${caseId}` : `Cuộc gọi mới · ${timeOf(c.startedAt)}`}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Bắt đầu {new Date(c.startedAt).toLocaleTimeString('vi-VN')} · {c.desk}
            </Typography>
          </Box>
          <Stack
            direction="row"
            spacing={1.5}
            sx={{
              alignItems: 'center',
              bgcolor: recording ? 'container.error' : 'surface.high',
              borderRadius: 1,
              pl: 1.5,
              pr: 0.75,
              py: 0.75,
            }}
          >
            <Box
              sx={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                bgcolor: recording ? 'error.main' : 'text.secondary',
              }}
            />
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {recording ? 'Đang ghi âm' : 'Cuộc gọi đã kết thúc'}{' '}
              {elapsed(c.startedAt, c.endedAt ? Date.parse(c.endedAt) : Date.now())}
            </Typography>
            {recording && <Waveform />}
            {recording ? (
              <Button
                variant="contained"
                color="error"
                size="small"
                startIcon={<Icon name="call_end" size={16} />}
                disabled={end.isPending}
                onClick={() => end.mutate()}
              >
                Kết thúc cuộc gọi
              </Button>
            ) : (
              <Button
                variant="outlined"
                size="small"
                startIcon={<Icon name="add_call" size={16} />}
                onClick={reset}
              >
                Cuộc gọi mới
              </Button>
            )}
          </Stack>
        </Stack>
        <Paper sx={{ flex: 1, overflow: 'auto', p: 2 }}>
          <Stack spacing={2}>
            {c.duplicate && !dupDismissed && !caseId && (
              <Notice
                tone="caution"
                icon="link"
                action={
                  <Stack direction="row" spacing={1}>
                    <Button
                      variant="contained"
                      color="inherit"
                      size="small"
                      sx={{ bgcolor: 'container.secondary' }}
                      startIcon={<Icon name="link" size={16} />}
                      onClick={() => link.mutate(c.duplicate!.incidentId)}
                    >
                      Gắn vào #{c.duplicate.incidentId}
                    </Button>
                    <Button size="small" onClick={() => setDupDismissed(true)}>
                      Ca mới
                    </Button>
                  </Stack>
                }
              >
                <b>
                  Có thể trùng ca đang mở #{c.duplicate.incidentId} ·{' '}
                  {c.duplicate.title.toLowerCase()}
                </b>
              </Notice>
            )}

            <Section title="Vị trí sự cố">
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 180px', gap: 1.5 }}>
                <Stack spacing={1.25}>
                  {row('Địa chỉ', long('location', 'Địa chỉ'), true)}
                  {row('Nguy hiểm, lối vào', long('hazards', 'Nguy hiểm, lối vào hiện trường'))}
                </Stack>
                <Box
                  sx={{
                    borderRadius: 1,
                    overflow: 'hidden',
                    border: 1,
                    borderColor: 'surface.highest',
                    minHeight: 92,
                  }}
                >
                  <Box sx={{ position: 'relative', height: '100%', minHeight: 92 }}>
                    {(() => {
                      const point = pin ?? (mapped ? c.geocoded!.location : null)
                      return (
                        <>
                          <MapView
                            markers={
                              point ? [{ id: 'loc', kind: 'incident', position: point }] : []
                            }
                            fit={point ? undefined : CITY}
                            controls={false}
                            minZoomSpan={120}
                            onPick={setPin}
                          />
                          <Typography
                            variant="caption"
                            sx={{
                              position: 'absolute',
                              left: 6,
                              bottom: 4,
                              px: 0.75,
                              borderRadius: 0.5,
                              bgcolor: 'rgba(255,255,255,.85)',
                              pointerEvents: 'none',
                            }}
                          >
                            {pin
                              ? 'Đã chọn trên bản đồ · bấm để đổi'
                              : point
                                ? 'Theo địa chỉ · bấm để chỉnh'
                                : 'Bấm vào bản đồ để chọn vị trí'}
                          </Typography>
                        </>
                      )
                    })()}
                  </Box>
                </Box>
              </Box>
            </Section>

            <Divider />
            <Section title="Tình trạng">
              <Stack spacing={1.25}>
                {choice('breathing', 'Thở', BREATHING_OPTIONS)}
                {/* Basic answers on the left, complaint and patient count pushed to the right edge. */}
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns:
                      '136px max-content minmax(16px, 1fr) max-content minmax(180px, 300px)',
                    columnGap: 1.5,
                    rowGap: 1.25,
                    alignItems: 'start',
                  }}
                >
                  <RowLabel label="Còn tỉnh" required />
                  {pills('conscious', 'Còn tỉnh', YES_NO_OPTIONS)}
                  <span />
                  <RowLabel label="Lý do gọi" />
                  {short('complaint', 'Lý do gọi', COMPLAINT_OPTIONS)}
                  <RowLabel label="Chảy máu nặng" required />
                  {pills('bleeding', 'Chảy máu nặng', YES_NO_OPTIONS)}
                  <span />
                  <RowLabel label="Số bệnh nhân" />
                  <Box sx={{ maxWidth: 120 }}>{short('patients', 'Số bệnh nhân')}</Box>
                </Box>
                {row('Triệu chứng', long('symptoms', 'Triệu chứng', true))}
                {c.matchedRecord && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Icon name="person_search" size={18} color="#44474E" />
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      Có thể là hồ sơ {c.matchedRecord.name}, {c.matchedRecord.age} tuổi ·{' '}
                      {c.matchedRecord.visits} lần cấp cứu trước
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<Icon name={linkRecord ? 'check' : 'link'} size={16} />}
                      onClick={() => setLinkRecord((v) => !v)}
                    >
                      {linkRecord ? 'Đã liên kết' : 'Liên kết hồ sơ'}
                    </Button>
                  </Stack>
                )}
              </Stack>
            </Section>

            <Divider />
            <Section title="Phân loại">
              <Stack spacing={1.25}>
                {levelBlock}
                {criteriaBlock}
              </Stack>
            </Section>

            <Divider />
            <Section title="Người gọi">
              <FieldLine
                items={[
                  { label: 'Họ tên', control: short('callerName', 'Họ tên người gọi') },
                  { label: 'Quan hệ', control: short('callerRelation', 'Quan hệ với bệnh nhân') },
                  {
                    label: 'Số điện thoại',
                    control: (
                      <AiText
                        label="Số điện thoại"
                        value={form.callerPhone}
                        onChange={set('callerPhone')}
                      />
                    ),
                  },
                ]}
              />
            </Section>

            <Divider />
            {row(
              'Ghi chú',
              <TextField
                value={form.note}
                onChange={(e) => set('note')(e.target.value)}
                fullWidth
                multiline
                minRows={3}
                size="small"
                slotProps={{ htmlInput: { 'aria-label': 'Ghi chú của điều phối viên' } }}
                sx={{ '& .MuiOutlinedInput-root': { bgcolor: '#fff' } }}
              />,
            )}
          </Stack>
        </Paper>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', pt: 1.5, minHeight: 52 }}>
          {caseId ? (
            <SaveStatus
              saving={saving}
              dirty={dirty}
              savedAt={savedAt}
              blocked={needsReason && !reason.trim()}
            />
          ) : (
            <Checklist items={checklist} />
          )}
          <Box sx={{ flex: 1 }} />
          {caseId ? (
            <>
              <Button
                variant="outlined"
                startIcon={<Icon name="description" size={18} />}
                onClick={() => navigate(`/dispatch/incidents/${caseId}`)}
              >
                Mở chi tiết ca
              </Button>
              <Button
                variant="contained"
                startIcon={<Icon name="save" size={18} />}
                disabled={!dirty || !ready || saving}
                onClick={() => save(false)}
              >
                Lưu thay đổi
              </Button>
            </>
          ) : (
            <>
              <Button color="error" onClick={() => setAbandonOpen(true)}>
                Bỏ cuộc gọi
              </Button>
              <Tooltip
                title={
                  ready
                    ? ''
                    : `Còn thiếu: ${checklist
                        .filter((x) => !x.done)
                        .map((x) => x.label.toLowerCase())
                        .join(', ')}`
                }
              >
                <span>
                  <Button
                    variant="contained"
                    startIcon={<Icon name="save" size={18} />}
                    disabled={!ready || create.isPending}
                    onClick={() => {
                      setHydrated(true)
                      create.mutate()
                    }}
                  >
                    Lưu và tạo ca
                  </Button>
                </span>
              </Tooltip>
            </>
          )}
        </Stack>
      </Stack>

      <Paper
        sx={{
          p: 2,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          bgcolor: 'surface.low',
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: '50%',
              bgcolor: 'ai.main',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <Icon name="wand_stars" size={18} />
          </Box>
          <Typography variant="subtitle1" sx={{ flex: 1 }}>
            Trợ lý AI
          </Typography>
          <Box
            sx={{
              px: 1,
              py: 0.25,
              borderRadius: 1,
              bgcolor: 'ai.container',
              color: 'ai.main',
              fontSize: 11.5,
              fontWeight: 500,
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
            }}
          >
            <Icon name={recording && c.analysing ? 'sync' : 'done'} size={14} />
            {recording && c.analysing ? 'Đang nghe' : 'Đã phân tích xong'}
          </Box>
        </Stack>
        <Transcript lines={c.transcript} recording={recording} grow={!caseId} />
        {caseId && <DispatchPanel id={caseId} />}
      </Paper>

      <AppDialog
        open={abandonOpen}
        onClose={() => setAbandonOpen(false)}
        icon="call_end"
        iconColor="error.main"
        title="Kết thúc cuộc gọi không tạo ca?"
        description="Bản ghi âm và lý do bỏ được lưu vào nhật ký. Thông tin đã nhập trên màn hình không được lưu."
        confirmLabel="Bỏ cuộc gọi"
        confirmColor="error"
        confirmDisabled={!abandonReason}
        busy={abandon.isPending}
        onConfirm={() => abandon.mutate()}
      >
        <RadioGroup value={abandonReason} onChange={(e) => setAbandonReason(e.target.value)}>
          {ABANDON.map((r) => (
            <FormControlLabel
              key={r}
              value={r}
              control={<Radio size="small" />}
              label={r}
              slotProps={{ typography: { sx: { fontSize: 14 } } }}
            />
          ))}
        </RadioGroup>
      </AppDialog>
    </Box>
  )
}

function fromIncident(i: Incident): Form {
  return {
    callerName: i.callerName,
    callerPhone: formatPhone(i.callerPhone),
    callerRelation: i.callerRelation,
    location: i.address,
    hazards: i.hazards === 'Không có nguy hiểm' ? '' : i.hazards,
    reason: i.reason,
    complaint: i.complaintCode ?? '',
    breathing: i.breathing ?? '',
    conscious: i.conscious ?? '',
    bleeding: i.severeBleeding ?? '',
    symptoms: i.symptoms,
    patients: String(i.estimatedPatients),
    note: i.dispatcherNote,
    criteria: i.criteria.filter((k) => !['GEN-01', 'GEN-02', 'GEN-03'].includes(k)).join(','),
  }
}

function Transcript({
  lines,
  recording,
  grow,
}: {
  lines: CallView['transcript']
  recording: boolean
  grow: boolean
}) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [lines.length])
  return (
    <Paper sx={{ p: 1.5, overflow: 'auto', flex: grow ? 1 : '0 1 38%', minHeight: 120 }}>
      <Typography variant="caption" color="text.secondary">
        Bản ghi lời thoại (tự động)
      </Typography>
      <Stack spacing={0.75} sx={{ mt: 0.75 }}>
        {lines.map((l, i) => (
          <Stack key={i} direction="row" spacing={1}>
            <Typography
              variant="caption"
              sx={{
                width: 92,
                flexShrink: 0,
                color: l.speaker === 'DISPATCHER' ? 'primary.main' : 'text.primary',
                fontWeight: 500,
              }}
            >
              {l.speaker === 'DISPATCHER' ? 'Điều phối viên' : 'Người gọi'}
            </Typography>
            <Typography variant="caption">{l.text}</Typography>
          </Stack>
        ))}
        {recording && (
          <Typography variant="caption" color="text.secondary">
            …
          </Typography>
        )}
        <div ref={end} />
      </Stack>
    </Paper>
  )
}

/** Right panel after the case exists: dispatch while still on the phone, or close as phone advice. */
function DispatchPanel({ id }: { id: string }) {
  const detail = useIncident(id)
  const inc = detail.data?.incident
  const advice = inc?.priority === 'P4'
  const options = useUnitOptions(id, !!inc && inc.status === 'OPEN' && !advice)
  const [picked, setPicked] = useState<string[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [note, setNote] = useState('')
  const [adviceText, setAdviceText] = useState('')
  const dispatch = useDispatch(id, () => {
    setPicked(null)
    setAdding(false)
    setNote('')
  })
  const close = useAction(
    () =>
      api.post(`/incidents/${id}/close`, {
        note: 'Đã tư vấn qua điện thoại, không xuất xe',
        advice: adviceText,
      }),
    {
      invalidate: [['incident', id], ['dashboard']],
      success: `Đã đóng ca #${id}: tư vấn qua điện thoại`,
    },
  )
  if (!inc) return <CircularProgress size={22} sx={{ m: 'auto', mt: 2 }} />
  const active = detail.data!.orders.filter(
    (o) => !['COMPLETED', 'SUPERSEDED', 'CANCELLED'].includes(o.status),
  )
  const sel = picked ?? (options.data?.[0] ? [options.data[0].unitId] : [])
  const toggle = (u: string) =>
    setPicked(sel.includes(u) ? sel.filter((x) => x !== u) : [...sel, u])
  const showPicker = inc.status === 'OPEN' && !advice && (!active.length || adding)
  return (
    <Box
      sx={{
        mt: 1.5,
        flex: 1,
        minHeight: 0,
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Divider sx={{ mb: 1.5 }} />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 500, flex: 1 }}>
          {advice ? `Ca #${id} · tư vấn qua điện thoại` : `Điều xe cho ca #${id}`}
        </Typography>
        <PriorityChip level={inc.priority} />
      </Stack>
      {inc.status !== 'OPEN' ? (
        <Notice tone="success" icon="check_circle">
          Ca đã {inc.status === 'CLOSED' ? 'đóng' : 'huỷ'}.
        </Notice>
      ) : advice ? (
        <Stack spacing={1.25}>
          <Notice tone="info" icon="support_agent">
            Mức Tư vấn không xuất xe. Ghi hướng dẫn đã đưa rồi đóng ca. Nếu tình trạng nặng lên, đổi
            mức ưu tiên ở form bên trái.
          </Notice>
          <TextField
            label="Hướng dẫn đã đưa qua điện thoại"
            value={adviceText}
            onChange={(e) => setAdviceText(e.target.value)}
            multiline
            minRows={2}
            sx={{ bgcolor: '#fff' }}
          />
          <Button
            variant="contained"
            startIcon={<Icon name="task_alt" size={18} />}
            disabled={!adviceText.trim() || close.isPending}
            onClick={() => close.mutate()}
          >
            Đóng ca: đã tư vấn
          </Button>
        </Stack>
      ) : (
        <Stack spacing={1}>
          {active.map((o) => (
            <OrderCard key={o.id} o={o} />
          ))}
          {showPicker ? (
            <>
              {active.length > 0 && (
                <Typography variant="caption" color="text.secondary">
                  Thêm đơn vị
                </Typography>
              )}
              <UnitPicker options={options.data} selected={sel} onToggle={toggle} limit={4} />
              <TextField
                size="small"
                label="Ghi chú cho kíp"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                multiline
                maxRows={3}
                sx={{ bgcolor: '#fff' }}
              />
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  sx={{ flex: 1 }}
                  startIcon={<Icon name="send" size={18} />}
                  disabled={!sel.length || dispatch.isPending}
                  onClick={() => dispatch.mutate({ unitIds: sel, note })}
                >
                  Điều xe{sel.length > 1 ? ` (${sel.length} xe)` : ''}
                </Button>
                {active.length > 0 && <Button onClick={() => setAdding(false)}>Huỷ</Button>}
              </Stack>
            </>
          ) : (
            <Button
              variant="outlined"
              startIcon={<Icon name="add" size={18} />}
              onClick={() => setAdding(true)}
            >
              Thêm đơn vị
            </Button>
          )}
        </Stack>
      )}
    </Box>
  )
}

/** Required answers for "Lưu và tạo ca": green check when given, grey circle while missing. */
function Checklist({ items }: { items: { label: string; done: boolean }[] }) {
  const left = items.filter((x) => !x.done).length
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
      <Typography variant="caption" sx={{ fontWeight: 500 }}>
        {left ? 'Cần để tạo ca:' : 'Đủ thông tin để tạo ca'}
      </Typography>
      {items.map((x) => (
        <Stack
          key={x.label}
          direction="row"
          spacing={0.25}
          sx={{ alignItems: 'center', color: x.done ? 'status.available.main' : 'text.secondary' }}
        >
          <Icon name={x.done ? 'check_circle' : 'radio_button_unchecked'} size={16} />
          <Typography
            variant="caption"
            sx={{
              fontWeight: x.done ? 400 : 500,
              color: x.done ? 'text.secondary' : 'text.primary',
            }}
          >
            {x.label}
          </Typography>
        </Stack>
      ))}
    </Stack>
  )
}

/** Where the case's changes stand: saving, waiting to be saved, or saved at a time. */
function SaveStatus({
  saving,
  dirty,
  savedAt,
  blocked,
}: {
  saving: boolean
  dirty: boolean
  savedAt: number | null
  blocked: boolean
}) {
  const [icon, color, text] = saving
    ? ['sync', 'primary.main', 'Đang lưu…']
    : blocked
      ? ['error', 'error.main', 'Chưa lưu được: cần lý do hạ mức']
      : dirty
        ? ['edit_note', 'priority.p3.main', 'Có thay đổi chưa lưu · tự động lưu sau 2 giây']
        : [
            'cloud_done',
            'status.available.main',
            savedAt
              ? `Đã lưu vào ca lúc ${new Date(savedAt).toLocaleTimeString('vi-VN')}`
              : 'Đã lưu vào ca',
          ]
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color }}>
      <Icon name={icon} size={18} />
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {text}
      </Typography>
    </Stack>
  )
}
