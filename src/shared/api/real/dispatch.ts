// Auth and dispatcher actions on the Spring Boot backend.

import { complaintName } from '../../lib/triage'
import type { SessionUser } from '../types'
import type { CallView as UiCall, Extraction, UnitOption as UiUnitOption } from '../views'
import { fail, setSessionUser } from '../mock/db'
import { playScript, scriptFor } from '../mock/scripts'
import { be, token, tryGet } from './client'
import {
  cancelOutcome,
  caseOutcome,
  ROLE,
  relationOf,
  type AccessTokenResponse,
  type CallView,
  type CaseListItem,
  type CaseView,
  type EncounterView,
  type OrderView,
  type SuggestionView,
  type UnitRecommendations,
  type UserProfile,
} from './dto'
import type { RealRoute } from './server'
import { caseUuid, invalidate, snapshot, watchCase } from './snapshot'

export function sessionUserOf(p: UserProfile): SessionUser {
  const role = ROLE[p.role]
  return {
    id: p.userId,
    username: p.username,
    name: p.fullName,
    displayName: p.fullName,
    role,
    unitType:
      role === 'HOSPITAL'
        ? 'HOSPITAL'
        : role === 'STATION' || ['DOCTOR', 'NURSE', 'DRIVER'].includes(role)
          ? 'STATION'
          : 'CENTER',
    unitId: p.orgId,
    email: p.email ?? '',
    position: '',
    unitName: p.orgName ?? (role === 'ADMIN' ? 'Quản trị hệ thống' : 'Trung tâm điều phối'),
    lastLoginAt: null,
  }
}

// ---------- Calls ----------

const HAZARD_LABEL: Record<string, string> = {
  TRAFFIC: 'Giao thông',
  FIRE: 'Cháy',
  SMOKE_GAS: 'Khói, khí độc',
  CHEMICAL: 'Hoá chất',
  ELECTRICAL: 'Điện',
  VIOLENCE_WEAPON: 'Bạo lực, vũ khí',
  WATER: 'Nước, đuối nước',
  HEIGHT: 'Trên cao',
  STRUCTURAL_COLLAPSE: 'Sập công trình',
  CROWD: 'Đám đông',
  INFECTIOUS: 'Lây nhiễm',
  ANIMAL: 'Động vật',
  OTHER: 'Khác',
}

/** Backend AI suggestions → the per-field extractions of the intake screen. */
function extractions(call: CallView, list: SuggestionView[]): Extraction[] {
  const out: Extraction[] = []
  const at = (s: SuggestionView) => {
    const sec = Math.max(
      0,
      Math.round((Date.parse(s.generatedAt) - Date.parse(call.startedAt)) / 1000),
    )
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
  }
  const push = (s: SuggestionView, field: Extraction['field'], label: string, value: unknown) => {
    if (value === undefined || value === null || value === '') return
    out.push({
      id: `${field}@${s.suggestionNo}`,
      field,
      label,
      value: String(value),
      confidence: Number(s.confidence),
      quote: s.evidenceText ?? '',
      at: at(s),
    })
  }
  for (const s of list
    .filter((x) => x.decision !== 'REJECTED')
    .sort((a, b) => a.generatedAt.localeCompare(b.generatedAt))) {
    const v = s.suggestedValue ?? {}
    if (s.targetField === 'INCIDENT_LOCATION') push(s, 'location', 'Địa chỉ', v.address)
    if (s.targetField === 'CHIEF_COMPLAINT') push(s, 'complaint', 'Lý do gọi', v.complaint_code)
    if (s.targetField === 'TRIAGE_CRITERION')
      push(
        s,
        'criteria',
        'Tiêu chí phân loại',
        (v.criterion_codes as string[] | undefined)?.join(', '),
      )
    if (s.targetField === 'SCENE_HAZARD')
      push(
        s,
        'hazards',
        'Nguy hiểm, lối vào hiện trường',
        (v.scene_hazards as string[] | undefined)?.map((h) => HAZARD_LABEL[h] ?? h).join(', '),
      )
    if (s.targetField === 'REPORTED_PATIENT') {
      push(s, 'patients', 'Số bệnh nhân', v.patient_count)
      push(s, 'breathing', 'Tình trạng thở', v.breathing)
      push(s, 'conscious', 'Còn tỉnh', v.consciousness)
      push(s, 'bleeding', 'Chảy máu nặng', v.severe_bleeding)
    }
  }
  return out
}

async function callView(id: string): Promise<UiCall> {
  const [c, suggestions] = await Promise.all([
    be.get<CallView>(`/calls/${id}`),
    tryGet<SuggestionView[]>(`/calls/${id}/suggestions`, []),
  ])
  const code = c.caseId
    ? ((await snapshot()).raw.caseCode.get(c.caseId) ??
      (await tryGet<CaseView | null>(`/cases/${c.caseId}`, null))?.caseCode ??
      null)
    : null
  // Call audio and live AI listening are not built yet: the demo plays a scripted conversation, unless
  // the backend already holds AI suggestions for this call. What the dispatcher saves goes to the database.
  const heard = playScript(scriptFor(c.callId), c.startedAt, c.endedAt)
  const loc = suggestions
    .filter((s) => s.targetField === 'INCIDENT_LOCATION' && s.decision !== 'REJECTED')
    .at(-1)?.suggestedValue
  const fromBackend = suggestions.length > 0
  const geocoded = fromBackend
    ? loc?.latitude != null && loc.address
      ? {
          address: String(loc.address),
          location: { lat: Number(loc.latitude), lng: Number(loc.longitude) },
          accuracyM: 30,
        }
      : null
    : heard.geocoded
  return {
    id: c.callId,
    startedAt: c.startedAt,
    endedAt: c.endedAt,
    desk: 'Bàn điều phối',
    incidentId: code,
    ...heard,
    extractions: fromBackend ? extractions(c, suggestions) : heard.extractions,
    geocoded,
    callerPhone: c.callerPhone || heard.callerPhone,
    duplicate: geocoded && !code ? await duplicateOf(geocoded.location) : null,
  }
}

/** An open case near the place the caller gave (backend: same area, created recently). */
async function duplicateOf(p: { lat: number; lng: number }): Promise<UiCall['duplicate']> {
  const near = await tryGet<CaseListItem[]>(
    `/cases/possible-duplicates?latitude=${p.lat}&longitude=${p.lng}`,
    [],
  )
  const d = near[0]
  if (!d) return null
  const min = Math.max(1, Math.round((Date.now() - Date.parse(d.createdAt)) / 60_000))
  return {
    incidentId: d.caseCode,
    title: complaintName(d.complaintCode) || 'Ca đang mở',
    reason: `Gần địa chỉ ${(d.incidentAddress ?? '').split(',')[0]} · tạo ${min} phút trước`,
  }
}

// ---------- Case fields from the intake form ----------

type Intake = Record<string, unknown>
const has = (b: Intake, k: string) => b[k] !== undefined
const str = (v: unknown) => (v === null || v === undefined ? null : String(v).trim() || null)
const digits = (v: unknown) => (v ? String(v).replace(/[^\d+]/g, '') || null : null)

async function saveCaller(callId: string, b: Intake, current?: CallView) {
  if (!has(b, 'callerName') && !has(b, 'callerPhone') && !has(b, 'callerRelation')) return
  await be.put(`/calls/${callId}/caller`, {
    callerPhone: has(b, 'callerPhone') ? digits(b.callerPhone) : (current?.callerPhone ?? null),
    callerName: has(b, 'callerName') ? str(b.callerName) : (current?.callerName ?? null),
    callerRelation: has(b, 'callerRelation')
      ? relationOf(String(b.callerRelation ?? ''))
      : (current?.callerRelation ?? 'UNKNOWN'),
  })
}

/** PUT /cases/{id}: the whole details block, fields absent from the form keep their value. */
async function saveDetails(c: CaseView, b: Intake): Promise<CaseView> {
  const loc = c.location ?? {
    address: null,
    latitude: null,
    longitude: null,
    note: null,
    source: null,
  }
  const r = c.reported ?? {
    reason: null,
    patientCount: null,
    age: null,
    sex: null,
    consciousness: null,
    breathing: null,
    severeBleeding: null,
    symptomOnsetAt: null,
  }
  const point = b.location as { lat: number; lng: number } | undefined
  return be.put<CaseView>(`/cases/${c.caseId}`, {
    version: c.version,
    complaintCode: has(b, 'complaintCode') ? str(b.complaintCode) : c.complaintCode,
    location: {
      address: has(b, 'address') ? str(b.address) : loc.address,
      latitude: point ? point.lat : loc.latitude,
      longitude: point ? point.lng : loc.longitude,
      note: has(b, 'hazards') ? str(b.hazards) : loc.note,
      source: point ? (b.locationSource ?? 'MAP_PICKED') : loc.source,
    },
    reported: {
      ...r,
      // Database v1.3 has no symptom column yet: the symptoms the dispatcher writes go into reported_reason.
      reason:
        has(b, 'symptoms') || has(b, 'reason') ? (str(b.symptoms) ?? str(b.reason)) : r.reason,
      patientCount: has(b, 'estimatedPatients')
        ? Math.max(1, Number(b.estimatedPatients) || 1)
        : r.patientCount,
      consciousness: has(b, 'conscious') ? str(b.conscious) : r.consciousness,
      breathing: has(b, 'breathing') ? str(b.breathing) : r.breathing,
      severeBleeding: has(b, 'severeBleeding') ? str(b.severeBleeding) : r.severeBleeding,
    },
    sceneHazards: c.sceneHazards,
    notifiedAgencies: c.notifiedAgencies,
    dispatcherNote: has(b, 'note') ? str(b.note) : c.dispatcherNote,
  })
}

async function saveTriage(c: CaseView, b: Intake): Promise<CaseView> {
  if (!has(b, 'priority') && !has(b, 'criteria')) return c
  const criteria = has(b, 'criteria')
    ? ((b.criteria as string[]) ?? [])
    : c.criteria.map((x) => x.code)
  const priority = (b.priority as string | undefined) ?? c.priority
  if (
    priority === c.priority &&
    criteria.join() === c.criteria.map((x) => x.code).join() &&
    (b.priorityOverrideReason ?? null) === c.priorityOverrideReason
  )
    return c
  return be.put<CaseView>(`/cases/${c.caseId}/triage`, {
    version: c.version,
    priority,
    priorityOverrideReason: str(b.priorityOverrideReason),
    criterionCodes: criteria,
  })
}

/** INTAKE → AWAITING_DISPATCH once the case has a level that sends a vehicle and a confirmed location. */
async function readyIfPossible(c: CaseView): Promise<CaseView> {
  if (c.status !== 'INTAKE' || !c.priority || c.priority === 'P4' || c.location?.latitude == null)
    return c
  return be.post<CaseView>(`/cases/${c.caseId}/ready-for-dispatch`, { version: c.version })
}

async function applyIntake(c: CaseView, b: Intake) {
  let x = await saveDetails(c, b)
  x = await saveTriage(x, b)
  return readyIfPossible(x)
}

async function fresh(code: string) {
  return be.get<CaseView>(`/cases/${await caseUuid(code)}`)
}

const done = <T>(v: T) => {
  invalidate()
  return v
}

// ---------- Routes ----------

export const authRoutes: RealRoute[] = [
  [
    'POST',
    '/auth/login',
    async ({ body }) => {
      const res = await be.post<AccessTokenResponse>('/auth/login', {
        username: String(body.username ?? '').trim(),
        password: body.password,
      })
      token.set(res.accessToken)
      setSessionUser(res.user.userId)
      return done({
        user: sessionUserOf(res.user),
        mustChangePassword: res.user.passwordChangeRequired,
      })
    },
  ],
  [
    'POST',
    '/auth/logout',
    async () => {
      await be.post('/auth/logout').catch(() => {})
      token.set(null)
      setSessionUser(null)
      invalidate()
    },
  ],
  ['GET', '/auth/me', async () => sessionUserOf(await be.get<UserProfile>('/account/me'))],
  [
    'POST',
    '/auth/password',
    async ({ body }) =>
      done(
        await be.put('/account/password', {
          currentPassword: body.current,
          newPassword: body.next,
        }),
      ),
  ],
  [
    'GET',
    '/auth/sessions',
    async () => [
      {
        id: 'current',
        userId: '',
        device: 'Trình duyệt này',
        ip: '',
        startedAt: new Date().toISOString(),
        active: true,
        current: true,
      },
    ],
  ],
  ['GET', '/auth/demo-accounts', async () => []],
]

export const dispatchRoutes: RealRoute[] = [
  [
    'POST',
    '/calls',
    async () =>
      callView(
        (
          await be.post<CallView>('/calls', {
            callerPhone: null,
            callerName: null,
            callerRelation: 'UNKNOWN',
          })
        ).callId,
      ),
  ],
  ['GET', '/calls/:id', ({ params }) => callView(params.id)],
  [
    'POST',
    '/calls/:id/end',
    async ({ params }) => {
      const c = await be.get<CallView>(`/calls/${params.id}`)
      if (!c.endedAt)
        await be.post(`/calls/${params.id}/end`, {
          outcome: c.caseId
            ? c.outcome === 'LINKED_EXISTING_CASE'
              ? 'LINKED_EXISTING_CASE'
              : 'CASE_CREATED'
            : 'DROPPED',
          adviceGiven: null,
        })
      return done(await callView(params.id))
    },
  ],
  [
    'POST',
    '/calls/:id/abandon',
    async ({ params, body }) => {
      const reason = String(body.reason ?? '')
      const outcome = /giả|quấy/i.test(reason)
        ? 'HOAX'
        : /nhầm số/i.test(reason)
          ? 'WRONG_NUMBER'
          : /tư vấn/i.test(reason)
            ? 'ADVICE_ONLY'
            : /chuyển/i.test(reason)
              ? 'TRANSFERRED'
              : 'DROPPED'
      await be.post(`/calls/${params.id}/end`, {
        outcome,
        adviceGiven: outcome === 'ADVICE_ONLY' ? reason : null,
      })
      return done(undefined)
    },
  ],
  [
    'POST',
    '/incidents',
    async ({ body }) => {
      const callId = String(body.callId ?? '')
      if (!callId) fail(400, 'Cần cuộc gọi để tạo ca.')
      if (!body.priority) fail(400, 'Cần phân loại trước khi tạo ca.')
      if (!body.address) fail(400, 'Cần địa chỉ sự cố.')
      await saveCaller(callId, body)
      const created = await be.post<CaseView>(`/calls/${callId}/case`)
      const c = await applyIntake(created, body)
      return done({ id: c.caseCode })
    },
  ],
  [
    'PATCH',
    '/incidents/:id',
    async ({ params, body }) => {
      const c = await fresh(params.id)
      if (c.status === 'CLOSED' || c.status === 'CANCELLED') fail(409, 'Ca đã đóng hoặc huỷ.')
      const calls = await tryGet<CallView[]>(`/cases/${c.caseId}/calls`, [])
      const first = calls[0]
      if (first && !first.endedAt) await saveCaller(first.callId, body, first)
      await applyIntake(c, body)
      return done({ id: c.caseCode })
    },
  ],
  [
    'POST',
    '/incidents/:id/calls',
    async ({ params, body }) => {
      await be.post(`/calls/${String(body.callId)}/link`, { caseId: await caseUuid(params.id) })
      return done({ id: params.id })
    },
  ],
  [
    'GET',
    '/incidents/:id',
    async ({ params, passthrough }) => {
      watchCase(params.id)
      const s = await snapshot()
      if (!s.raw.cases.has(params.id)) invalidate()
      return passthrough()
    },
  ],
  [
    'GET',
    '/incidents/:id/unit-options',
    async ({ params }) => {
      const r = await tryGet<UnitRecommendations | null>(
        `/cases/${await caseUuid(params.id)}/unit-recommendations`,
        null,
      )
      const s = await snapshot()
      return (r?.units ?? []).map((u) => {
        const meters = u.estimate?.distanceMeters ?? (u.estimate?.distanceKm ?? 0) * 1000
        const dur = (u.estimate as { duration?: string } | null)?.duration
        const minutes = dur
          ? Math.max(1, Math.round(parseDuration(dur) / 60))
          : Math.max(2, Math.round((meters / 1000) * 2.5 + 1))
        return {
          unitId: u.unitId,
          code: u.unitCode,
          plate: u.plateNumber,
          type: u.vehicleType === 'BASIC' ? 'BLS' : 'ALS',
          stationName: s.db.stations.find((x) => x.id === u.stationId)?.name ?? '',
          distanceKm: Math.round(meters / 100) / 10,
          etaMinutes: minutes,
          recommended: u.recommended,
        } satisfies UiUnitOption
      })
    },
  ],
  [
    'POST',
    '/incidents/:id/orders',
    async ({ params, body }) => {
      let c = await fresh(params.id)
      if (c.priority === 'P4')
        fail(409, 'Mức Tư vấn không xuất xe. Đổi mức ưu tiên nếu cần điều xe.')
      if (c.status === 'INTAKE') c = await readyIfPossible(c)
      if (c.status === 'INTAKE')
        fail(
          409,
          'Ca chưa có toạ độ hiện trường. Chọn vị trí trên bản đồ ở màn Tiếp nhận trước khi điều xe.',
        )
      const ids = (body.unitIds as string[]) ?? []
      if (!ids.length) fail(400, 'Chọn ít nhất một đơn vị.')
      const created: string[] = []
      for (const unitId of ids)
        created.push(
          (await be.post<OrderView>(`/cases/${c.caseId}/orders`, { unitId, responseMode: null }))
            .orderId,
        )
      return done({ orderIds: created.map((id) => id.slice(-6).toUpperCase()) })
    },
  ],
  [
    'GET',
    '/incidents/:id/close-check',
    async ({ params, passthrough }) => (watchCase(params.id), passthrough()),
  ],
  [
    'POST',
    '/incidents/:id/close',
    async ({ params, body }) => {
      const c = await fresh(params.id)
      if (body.advice && (c.priority === 'P4' || c.status === 'INTAKE')) {
        if (c.priority !== 'P4') fail(409, 'Chỉ đóng ca tư vấn khi mức ưu tiên là P4 Tư vấn.')
        await be.post(`/cases/${c.caseId}/advice-only`, {
          version: c.version,
          adviceGiven: String(body.advice),
        })
      } else {
        const encounters = await tryGet<EncounterView[]>(`/cases/${c.caseId}/encounters`, [])
        await be.post(`/cases/${c.caseId}/close`, {
          version: c.version,
          outcome: caseOutcome(encounters.map((e) => e.disposition)),
        })
      }
      return done(undefined)
    },
  ],
  [
    'POST',
    '/incidents/:id/cancel',
    async ({ params, body }) => {
      const c = await fresh(params.id)
      const reason = String(body.reason ?? '')
      if (!reason) fail(400, 'Chọn lý do huỷ.')
      await be.post(`/cases/${c.caseId}/cancel`, {
        version: c.version,
        outcome: cancelOutcome(reason),
        reason: [reason, str(body.note)].filter(Boolean).join(' · '),
      })
      return done(undefined)
    },
  ],
]

/** ISO-8601 duration ("PT7M30S") → seconds. */
function parseDuration(d: string) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(d)
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

export const caseTitle = (c: CaseView) =>
  complaintName(c.complaintCode) || c.reported?.reason || 'Ca mới'
