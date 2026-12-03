// Crew (doctor, nurse, driver) and hospital actions on the Spring Boot backend.

import type { HospitalOption as UiHospitalOption, CrewHome } from '../views'
import type { MissionOutcome, PatientCondition } from '../types'
import { fail } from '../mock/db'
import { shiftDate, vnHour } from '../../lib/time'
import { hospitalOptions, hospitalView, patientView, unitView } from '../mock/views'
import { be, tryGet } from './client'
import {
  BE_LOAD,
  DISPOSITION_OF,
  NOTE_MARK,
  SPECIALTY_LABEL,
  type DutyView,
  type EncounterRequest,
  type EncounterView,
  type HospitalOption,
  type OrderView,
} from './dto'
import type { RealRoute } from './server'
import { invalidate, patientId, snapshot, type Snapshot } from './snapshot'

const done = <T>(v: T) => {
  invalidate()
  return v
}

function myOrder(s: Snapshot, id: string): OrderView {
  const o = s.raw.mission?.order
  if (!o || (o.orderId !== id && id !== 'current')) fail(404, 'Không tìm thấy lệnh của xe bạn.')
  return o!
}

const caseCode = (s: Snapshot, caseId: string) =>
  s.raw.caseCode.get(caseId) ?? fail(404, 'Không tìm thấy ca.')
const encounterOf = (s: Snapshot, o: OrderView) =>
  [...s.raw.encounters.values()].find((e) => e.orderId === o.orderId)
const activeRequest = (s: Snapshot, e: EncounterView) =>
  [...s.raw.requests.values()]
    .filter(
      (r) =>
        r.caseId === e.caseId &&
        r.patientLabel === e.patientLabel &&
        !['CANCELLED', 'DECLINED', 'CLOSED'].includes(r.status),
    )
    .at(-1)

const milestone = (orderId: string, status: string) =>
  be.post<OrderView>(`/orders/${orderId}/milestones`, { status })

/** The encounter (patient record) of this order, created and assigned on first use. */
async function ensureEncounter(s: Snapshot, o: OrderView, wanted?: string): Promise<EncounterView> {
  const mine = encounterOf(s, o)
  if (mine) return mine
  const enc = (label: string) => `/cases/${o.caseId}/encounters/${encodeURIComponent(label)}`
  const free = wanted
    ? s.raw.encounters.get(wanted)
    : [...s.raw.encounters.values()].find((e) => e.caseId === o.caseId && !e.orderId)
  if (free?.orderId && free.orderId !== o.orderId)
    fail(409, `${free.patientLabel} đã được gán cho xe khác.`)
  const e = free ?? (await be.post<EncounterView>(`/cases/${o.caseId}/encounters`, {}))
  return be.put<EncounterView>(`${enc(e.patientLabel)}/order`, { orderId: o.orderId })
}

const request = (e: EncounterView): EncounterRequest => ({
  sceneTriageColor: e.sceneTriageColor,
  estimatedAge: e.estimatedAge,
  physicalDescription: e.physicalDescription,
  disposition: e.disposition,
  patientId: e.patientId,
  medicalSpecialty: e.medicalSpecialty,
  provisionalDiagnosis: e.provisionalDiagnosis,
})
const putEncounter = (e: EncounterView, change: Partial<EncounterRequest>) =>
  be.put<EncounterView>(`/cases/${e.caseId}/encounters/${encodeURIComponent(e.patientLabel)}`, {
    ...request(e),
    ...change,
  })

async function patientResult(caseId: string, label: string) {
  invalidate()
  const s = await snapshot(0)
  const p = s.db.patients.find((x) => x.id === patientId(caseCode(s, caseId), label))
  return p ? patientView(s.db, p) : null
}

function careRecord(vitals: Record<string, unknown> | undefined, text?: string) {
  const [sys, dia] = String(vitals?.bp ?? '')
    .split('/')
    .map((x) => Number(x) || null)
  const n = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v))
  return {
    occurredAt: new Date().toISOString(),
    consciousnessLevel: vitals?.avpu ?? null,
    heartRate: n(vitals?.pulse),
    respiratoryRate: n(vitals?.rr),
    spo2: n(vitals?.spo2),
    temperature: n(vitals?.temp) || null,
    systolicBp: sys ?? null,
    diastolicBp: dia ?? null,
    observation: null,
    intervention: text ?? null,
  }
}

const REPLACEMENT_REASON = (text: string) =>
  /hỏng|xe|máy|lốp/i.test(text)
    ? 'VEHICLE_BREAKDOWN'
    : /kẹt|tắc|đường|ngập/i.test(text)
      ? 'TRAFFIC_BLOCKED'
      : /an toàn|nguy hiểm|tấn công/i.test(text)
        ? 'SAFETY_RISK'
        : /thiếu người|ốm|kíp/i.test(text)
          ? 'CREW_UNAVAILABLE'
          : 'OTHER'

// ---------- Schedule ----------

async function duties(from: Date, to: Date) {
  return tryGet<DutyView[]>(`/me/duties?from=${from.toISOString()}&to=${to.toISOString()}`, [])
}
const slotOf = (iso: string) => {
  const h = vnHour(new Date(iso))
  return h >= 6 && h < 14 ? 1 : h >= 14 && h < 22 ? 2 : 3
}

export const crewRoutes: RealRoute[] = [
  [
    'GET',
    '/crew/home',
    async () => {
      const s = await snapshot()
      const now = Date.now()
      const list = await duties(new Date(now - 12 * 3_600_000), new Date(now + 7 * 86_400_000))
      const current =
        list.find((d) => Date.parse(d.startAt) <= now && now < Date.parse(d.endAt)) ??
        list.find((d) => Date.parse(d.startAt) > now)
      const u = s.db.units[0]
      const o = s.raw.mission?.order
      const home: CrewHome = {
        unit: u ? unitView(s.db, u) : null,
        crew: s.db.crews[0] ?? null,
        shift: current
          ? {
              date: shiftDate(new Date(current.startAt)),
              slot: slotOf(current.startAt),
              startsInMin: Math.round((Date.parse(current.startAt) - now) / 60_000),
              inProgress: Date.parse(current.startAt) <= now,
            }
          : null,
        clockedInAt: current?.clockedInAt && !current.clockedOutAt ? current.clockedInAt : null,
        activeOrderId: o && o.status !== 'ISSUED' ? o.orderId : null,
        pendingOrderId: o?.status === 'ISSUED' ? o.orderId : null,
        recent: [],
      }
      return home
    },
  ],
  [
    'GET',
    '/schedule/week',
    async ({ query }) => {
      const start = query.get('start') ?? shiftDate()
      const from = new Date(`${start}T00:00:00+07:00`)
      const list = await duties(
        new Date(from.getTime() - 7 * 86_400_000),
        new Date(from.getTime() + 14 * 86_400_000),
      )
      const days = Array.from({ length: 7 }, (_, i) =>
        new Date(from.getTime() + i * 86_400_000).toISOString().slice(0, 10),
      )
      const now = Date.now()
      const entries = list.map((d) => {
        const date = shiftDate(new Date(d.startAt))
        const inNow = Date.parse(d.startAt) <= now && now < Date.parse(d.endAt)
        return {
          date,
          slot: slotOf(d.startAt),
          label: d.unitCode ? `Xe ${d.unitCode}` : 'Trực điều phối',
          duty: 'MAIN' as const,
          state: inNow
            ? 'TODAY'
            : Date.parse(d.endAt) < now
              ? d.clockedInAt
                ? 'DONE'
                : 'MISSED'
              : 'UPCOMING',
          clockIn: d.clockedInAt,
          clockOut: d.clockedOutAt,
          startsAt: d.startAt,
          endsAt: d.endAt,
          shiftId: d.shiftId,
        }
      })
      return {
        start,
        days,
        entries,
        current: entries.find((e) => e.state === 'TODAY') ?? null,
        coworkers: [],
      }
    },
  ],
  [
    'POST',
    '/schedule/clock-in',
    async () => {
      const now = Date.now()
      const d = (await duties(new Date(now - 12 * 3_600_000), new Date(now + 3_600_000))).find(
        (x) => Date.parse(x.startAt) - 30 * 60_000 <= now && now < Date.parse(x.endAt),
      )
      if (!d) fail(409, 'Bạn không có ca trực nào đang diễn ra.')
      return done(await be.post(`/me/shifts/${d!.shiftId}/clock-in`))
    },
  ],
  [
    'POST',
    '/schedule/clock-out',
    async () => {
      const now = Date.now()
      const d = (await duties(new Date(now - 24 * 3_600_000), new Date(now + 3_600_000))).find(
        (x) => x.clockedInAt && !x.clockedOutAt,
      )
      if (!d) fail(409, 'Bạn chưa vào ca.')
      return done(await be.post(`/me/shifts/${d!.shiftId}/clock-out`))
    },
  ],
  [
    'POST',
    '/crew/return',
    async () => {
      const o = (await snapshot(0)).raw.mission?.order
      if (!o || o.status !== 'COMPLETED') fail(409, 'Xe không ở trạng thái đang về trạm.')
      return done(await milestone(o!.orderId, 'RETURNED'))
    },
  ],
  [
    'POST',
    '/crew/orders/:id/accept',
    async ({ params }) => {
      const o = myOrder(await snapshot(0), params.id)
      if (o.status !== 'ISSUED') fail(409, 'Lệnh này không còn chờ xác nhận.')
      // Database v1.3 records one acknowledgement per order: the first member who confirms starts the unit.
      await milestone(o.orderId, 'ACKNOWLEDGED')
      await milestone(o.orderId, 'EN_ROUTE')
      return done({ started: true, pending: [] as string[] })
    },
  ],
  [
    'POST',
    '/crew/orders/:id/arrive',
    async ({ params }) => {
      const s = await snapshot(0)
      const o = myOrder(s, params.id)
      if (o.status === 'TRANSPORTING') {
        const e = encounterOf(s, o)
        const r = e ? activeRequest(s, e) : undefined
        if (!r) fail(409, 'Chưa gửi thông báo tới bệnh viện nào.')
        // Database v1.3: the hospital acknowledges the notice before the crew records the arrival (rule R14).
        if (r!.status === 'CREATED' || r!.status === 'DELIVERED') {
          const h = s.db.hospitals.find((x) => x.id === r!.hospitalId)
          fail(
            409,
            `${h?.name ?? 'Bệnh viện'} chưa tiếp nhận thông báo. Gọi đường dây cấp cứu ${h?.hotline ?? ''} để bệnh viện bấm "Tiếp nhận" rồi ghi đã đến.`,
          )
        }
        await be.post(`/receiving-requests/${r!.requestId}/arrival`)
      } else await milestone(o.orderId, 'ON_SCENE')
      return done(undefined)
    },
  ],
  [
    'POST',
    '/crew/orders/:id/patient',
    async ({ params, body }) => {
      const s = await snapshot(0)
      const o = myOrder(s, params.id)
      const e = await ensureEncounter(s, o, body.patientId as string | undefined)
      return patientResult(e.caseId, e.patientLabel)
    },
  ],
  [
    'PATCH',
    '/crew/patients/:id',
    async ({ params, body }) => {
      const s = await snapshot(0)
      const e = s.raw.encounters.get(params.id) ?? fail(404, 'Không tìm thấy bệnh nhân.')
      if (body.vitals)
        await be.post(
          `/cases/${e.caseId}/encounters/${encodeURIComponent(e.patientLabel)}/care-records`,
          careRecord(body.vitals as Record<string, unknown>),
        )
      const change: Partial<EncounterRequest> = {}
      if ('age' in body)
        change.estimatedAge = body.age === null || body.age === '' ? null : Number(body.age)
      if ('summary' in body) change.provisionalDiagnosis = String(body.summary ?? '') || null
      if ('history' in body || 'sex' in body || 'name' in body) {
        const parts = [
          body.name && `Họ tên: ${body.name}`,
          body.sex && `Giới: ${body.sex === 'M' ? 'nam' : 'nữ'}`,
          body.history && `Tiền sử: ${body.history}`,
        ].filter(Boolean)
        if (parts.length) change.physicalDescription = parts.join(' · ')
      }
      if (Object.keys(change).length) await putEncounter(e, change)
      return patientResult(e.caseId, e.patientLabel)
    },
  ],
  [
    'POST',
    '/crew/patients/:id/care',
    async ({ params, body }) => {
      const s = await snapshot(0)
      const e = s.raw.encounters.get(params.id) ?? fail(404, 'Không tìm thấy bệnh nhân.')
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung xử trí.')
      await be.post(
        `/cases/${e.caseId}/encounters/${encodeURIComponent(e.patientLabel)}/care-records`,
        careRecord(undefined, text),
      )
      return patientResult(e.caseId, e.patientLabel)
    },
  ],
  [
    'GET',
    '/crew/hospital-options',
    async () => {
      const s = await snapshot()
      const o = s.raw.mission?.order ?? fail(404, 'Bạn không có nhiệm vụ đang mở.')
      const inc = s.db.incidents.find((i) => i.id === caseCode(s, o.caseId))!
      const unit = s.db.units.find((u) => u.id === o.unitId)
      const e = encounterOf(s, o)
      // Without a patient record yet, rank locally on the same rules as the mock.
      if (!e) return hospitalOptions(s.db, inc, unit?.position ?? inc.location)
      const list = await tryGet<HospitalOption[]>(
        `/cases/${o.caseId}/encounters/${encodeURIComponent(e.patientLabel)}/hospital-recommendations`,
        [],
      )
      return list.flatMap((h, i): UiHospitalOption[] => {
        const base = s.db.hospitals.find((x) => x.id === h.hospitalId)
        if (!base) return []
        const est = h.estimate as { distanceMeters?: number; duration?: string } | null
        const km = (est?.distanceMeters ?? 0) / 1000
        const min = est?.duration
          ? Math.max(
              1,
              Math.round(
                Number(/(\d+)M/.exec(est.duration)?.[1] ?? 0) +
                  Number(/(\d+)H/.exec(est.duration)?.[1] ?? 0) * 60,
              ),
            )
          : Math.max(2, Math.round(km * 2.5 + 1))
        return [
          {
            ...hospitalView(s.db, base),
            score: Math.max(20, 96 - i * 8 - (h.coversRequiredSpecialties ? 0 : 20)),
            distanceKm: Math.round(km * 10) / 10,
            etaMinutes: min,
            matched: h.matchedSpecialties.map((x) => SPECIALTY_LABEL[x] ?? x),
            missing: h.coversRequiredSpecialties ? [] : ['Thiếu chuyên khoa theo lý do gọi'],
          },
        ]
      })
    },
  ],
  [
    'POST',
    '/crew/orders/:id/destination',
    async ({ params, body }) => {
      const s = await snapshot(0)
      const o = myOrder(s, params.id)
      if (!['ON_SCENE', 'TRANSPORTING'].includes(o.status))
        fail(409, 'Chỉ chọn bệnh viện khi đã ở hiện trường hoặc đang chuyển viện.')
      const e = await ensureEncounter(s, o)
      const hospitalId = String(body.hospitalId)
      const previous = activeRequest(s, e)
      if (previous?.hospitalId === hospitalId) fail(409, 'Đã gửi thông báo tới bệnh viện này.')
      const h = s.db.hospitals.find((x) => x.id === hospitalId)
      if (previous)
        await be.post(`/receiving-requests/${previous.requestId}/withdrawal`, {
          reason: `Bác sĩ đổi sang ${h?.name ?? 'bệnh viện khác'}`,
        })
      const inc = s.db.incidents.find((i) => i.id === caseCode(s, o.caseId))
      const minutes =
        h && inc
          ? Math.max(
              2,
              Math.round(
                Math.hypot(h.location.lat - inc.location.lat, h.location.lng - inc.location.lng) *
                  111 *
                  2.5 +
                  1,
              ),
            )
          : 15
      await be.post('/receiving-requests', {
        caseId: o.caseId,
        patientLabel: e.patientLabel,
        hospitalId,
        eta: new Date(Date.now() + minutes * 60_000).toISOString(),
        requiredResources: [],
      })
      if (o.status === 'ON_SCENE') await milestone(o.orderId, 'TRANSPORTING')
      return done(undefined)
    },
  ],
  [
    'POST',
    '/crew/notices/:id/messages',
    async ({ params, body }) => {
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung.')
      return done(await be.post(`/receiving-requests/${params.id}/messages`, { content: text }))
    },
  ],
  [
    'POST',
    '/crew/orders/:id/outcome',
    async ({ params, body }) => {
      const s = await snapshot(0)
      const o = myOrder(s, params.id)
      const outcome = body.outcome as MissionOutcome
      if (!outcome) fail(400, 'Chọn kết quả nhiệm vụ.')
      let e = encounterOf(s, o)
      if (!e && outcome !== 'NO_PATIENT') e = await ensureEncounter(s, o)
      if (e) e = await putEncounter(e, { disposition: DISPOSITION_OF[outcome] })
      if (outcome === 'HANDED_OVER') {
        const r = e ? activeRequest(s, e) : undefined
        if (!r) fail(409, 'Chưa gửi thông báo tới bệnh viện nào.')
        const summary = [
          String(body.summary ?? '').trim(),
          body.receiver ? `Người nhận: ${String(body.receiver).trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n')
        const note = String(body.note ?? '').trim()
        await be.post(`/receiving-requests/${r!.requestId}/handover`, {
          patientCondition: (body.condition as PatientCondition) ?? 'STABLE',
          summary: note ? summary + NOTE_MARK + note : summary,
        })
      }
      if (o.status === 'EN_ROUTE' || o.status === 'ACKNOWLEDGED')
        await milestone(o.orderId, 'ON_SCENE')
      await milestone(o.orderId, 'COMPLETED')
      return done(undefined)
    },
  ],
  [
    'POST',
    '/crew/orders/:id/force-majeure',
    async ({ params, body }) => {
      const o = myOrder(await snapshot(0), params.id)
      return done(
        await be.post(`/orders/${o.orderId}/cancellations`, {
          reason: REPLACEMENT_REASON(String(body.reason ?? '')),
        }),
      )
    },
  ],
]

// ---------- Hospital ----------

const notYet = (what: string) =>
  fail(501, `${what} chưa có ở backend (database v1.3). Sẽ bổ sung cùng các migration Flyway mới.`)

export const hospitalRoutes: RealRoute[] = [
  [
    'POST',
    '/hospital/notices/:id/open',
    async ({ params }) => {
      const s = await snapshot(0)
      const r = s.raw.requests.get(params.id) ?? fail(404, 'Không tìm thấy thông báo.')
      if (r.status === 'CREATED' || r.status === 'DELIVERED')
        await be.post(`/receiving-requests/${r.requestId}/acknowledgement`)
      return done(undefined)
    },
  ],
  [
    'POST',
    '/hospital/notices/:id/messages',
    async ({ params, body }) => {
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung.')
      return done(await be.post(`/receiving-requests/${params.id}/messages`, { content: text }))
    },
  ],
  [
    'POST',
    '/hospital/handovers/:id/sign',
    async ({ params }) => done(await be.post(`/handovers/${params.id}/confirmation`)),
  ],
  ['POST', '/hospital/handovers/:id/dispute', async () => notYet('Ghi "không đồng ý bàn giao"')],
  [
    'POST',
    '/hospital/status',
    async ({ body }) => {
      const s = await snapshot(0)
      const hospitalId = s.raw.me.orgId ?? fail(403, 'Chỉ nhân viên bệnh viện dùng chức năng này.')
      const available = (body.available as Record<string, number>) ?? {}
      const prev = s.db.reports
        .filter((r) => r.hospitalId === hospitalId)
        .sort((a, b) => b.at.localeCompare(a.at))[0]
      const facilities = s.db.facilities.filter((f) => f.hospitalId === hospitalId)
      if (!facilities.length) fail(409, 'Bệnh viện chưa có hạng mục nào để báo cáo.')
      const resources = facilities.map((f) => {
        const count = available[f.id] ?? prev?.available[f.id] ?? null
        if (count !== null && (count < 0 || count > f.total))
          fail(400, `${f.name}: số còn trống phải từ 0 đến ${f.total}.`)
        const type = f.id.slice(hospitalId.length + 1)
        return {
          resourceTypeId: type === 'hscc' ? 'ICU_BED' : type,
          totalCapacity: f.total,
          availableCount: count,
          operationalStatus:
            f.state === 'PAUSED' || count === 0
              ? 'UNAVAILABLE'
              : count !== null && count <= Math.max(1, f.total * 0.2)
                ? 'LIMITED'
                : 'AVAILABLE',
        }
      })
      return done(
        await be.post(`/hospitals/${hospitalId}/capacity-reports`, {
          workloadLevel: BE_LOAD[body.load as keyof typeof BE_LOAD] ?? 'NORMAL',
          note: String(body.note ?? '') || null,
          resources,
        }),
      )
    },
  ],
  ['POST', '/hospital/facilities', async () => notYet('Thêm hạng mục riêng của bệnh viện')],
  ['PATCH', '/hospital/facilities/:id', async () => notYet('Sửa hạng mục riêng của bệnh viện')],
  ['PATCH', '/hospital/profile', async () => notYet('Sửa liên hệ bệnh viện từ màn này')],
]
