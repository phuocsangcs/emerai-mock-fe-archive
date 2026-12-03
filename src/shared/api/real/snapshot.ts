// Builds the frontend's data model (the same `Db` the mock backend keeps) from what the signed-in
// user may read on the Spring Boot backend. Screens then reuse the view builders of the mock, so
// both modes render the same way. Ids: a case is known by its case code (shown as #EC-...), a
// patient by "<case code>~<patient label>", everything else by the backend UUID.

import { complaintName } from '../../lib/triage'
import { currentSlot, shiftDate } from '../../lib/time'
import type {
  Account,
  Ambulance,
  CareEntry,
  DispatchOrder,
  Facility,
  Handover,
  Hospital,
  Incident,
  LatLng,
  Patient,
  Priority,
  ReceivingNotice,
  ReceptionReport,
  Route,
  Station,
  Unit,
  UnitStatus,
  Vitals,
} from '../types'
import { setSessionUser } from '../mock/db'
import { distanceKm, etaMinutes, pointAlong, routePath } from '../mock/geo'
import { DB_VERSION, type Db } from '../mock/seed'
import { be, tryGet } from './client'
import {
  ACCOUNT_STATUS,
  geo,
  LOAD,
  NOTE_MARK,
  NOTICE_STATUS,
  OUTCOME_OF,
  orderStatus,
  RELATION_LABEL,
  ROLE,
  SPECIALTY_LABEL,
  VEHICLE,
  type AmbulanceView,
  type CallView,
  type CapacityReportView,
  type CareRecordView,
  type CaseListItem,
  type CaseView,
  type DutyMember,
  type EncounterView,
  type HandoverView,
  type HospitalView,
  type MessageView,
  type MissionView,
  type OrderView,
  type Page,
  type ReceivingRequestView,
  type ResourceType,
  type StationView,
  type UnitView,
  type UserProfile,
  type UserView,
} from './dto'

/** Backend records behind the snapshot, for the write handlers (versions, UUIDs, labels). */
export type Raw = {
  me: UserProfile
  cases: Map<string, CaseView>
  caseId: Map<string, string>
  caseCode: Map<string, string>
  orders: Map<string, OrderView>
  encounters: Map<string, EncounterView>
  requests: Map<string, ReceivingRequestView>
  handovers: Map<string, HandoverView>
  calls: Map<string, CallView[]>
  units: Map<string, UnitView>
  mission: MissionView | null
  resourceTypes: ResourceType[]
}
export type Snapshot = { db: Db; raw: Raw; at: number }

export const patientId = (code: string, label: string) => `${code}~${label}`
export const splitPatientId = (id: string) => {
  const i = id.indexOf('~')
  return { code: id.slice(0, i), label: id.slice(i + 1) }
}

const CREW = new Set(['DOCTOR', 'NURSE', 'DRIVER'])
const ACTIVE_ORDER = new Set(['ISSUED', 'ACKNOWLEDGED', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING'])
const P = (p: string | null | undefined): Priority =>
  p === 'P1' || p === 'P2' || p === 'P3' || p === 'P4' ? p : 'P3'

/** Cases opened from a detail page stay loaded in full, even when closed. */
const watched = new Set<string>()
export const watchCase = (code: string) => watched.add(code)

function emptyDb(): Db {
  return {
    version: DB_VERSION,
    createdAt: new Date().toISOString(),
    seq: {},
    accounts: [],
    sessions: [],
    stations: [],
    ambulances: [],
    crews: [],
    units: [],
    stationShifts: [],
    centerShifts: [],
    clockIns: [],
    incidents: [],
    patients: [],
    orders: [],
    replacements: [],
    hospitals: [],
    facilities: [],
    reports: [],
    notices: [],
    handovers: [],
    audit: [],
    calls: [],
  }
}

// ---------- People ----------

function account(
  db: Db,
  u: {
    userId: string
    username?: string
    fullName: string
    role: string
    orgId?: string | null
    email?: string | null
    phoneNumber?: string | null
    position?: string | null
    accountStatus?: UserView['accountStatus']
    passwordChangeRequired?: boolean
  },
) {
  const existing = db.accounts.find((a) => a.id === u.userId)
  if (existing) return existing
  const role = ROLE[u.role as keyof typeof ROLE] ?? 'DISPATCHER'
  const unitType: Account['unitType'] =
    role === 'HOSPITAL' ? 'HOSPITAL' : role === 'STATION' || CREW.has(role) ? 'STATION' : 'CENTER'
  const name = u.fullName.replace(/^(BS|ĐD|Lái xe|Điều dưỡng)\.?\s+/i, '')
  const a: Account & { password: string } = {
    id: u.userId,
    username: u.username ?? '',
    name,
    displayName: role === 'DOCTOR' && !/^BS/i.test(u.fullName) ? `BS. ${u.fullName}` : u.fullName,
    role,
    unitType,
    unitId: u.orgId ?? null,
    email: u.email ?? '',
    phone: u.phoneNumber ?? '',
    status: u.accountStatus ? ACCOUNT_STATUS[u.accountStatus] : 'ACTIVE',
    failedAttempts: 0,
    lastLoginAt: null,
    createdAt: '',
    createdBy: '',
    position: u.position ?? '',
    certificate: null,
    licenseNo: null,
    personnelStatus: 'OFF_SHIFT',
    leaveUntil: null,
    mustChangePassword: !!u.passwordChangeRequired || u.accountStatus === 'PENDING_ACTIVATION',
    password: '',
  }
  db.accounts.push(a)
  return a
}

/** Crew member known only by id (a crew cannot list users): shown by role. */
const ROLE_WORD: Record<string, string> = {
  DOCTOR: 'Bác sĩ kíp',
  NURSE: 'Điều dưỡng kíp',
  DRIVER: 'Lái xe kíp',
}
const placeholder = (db: Db, id: string, role: string) =>
  account(db, { userId: id, fullName: ROLE_WORD[role] ?? 'Thành viên kíp', role })

// ---------- Organisations ----------

const initials = (name: string) =>
  name
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((w) => /^[A-ZÀ-Ỹ0-9]/.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 6) || name.slice(0, 4)

function station(s: StationView): Station {
  const o = s.organization
  return {
    id: s.stationId,
    code: initials(o.name),
    name: o.name,
    address: o.address ?? '',
    location: geo(o.location),
    phone: o.contactPhones[0] ?? '',
    coverage: s.serviceArea ?? '',
    coverageRadiusKm: 5,
    openedAt: '',
    status: s.operationalStatus === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
    leadDoctor: '',
    updatedAt: s.statusUpdatedAt ?? '',
    updatedBy: '',
    contacts: o.contactPhones.map((v, i) => ({
      label: i === 0 ? 'Điện thoại trạm' : 'Điện thoại',
      value: v,
    })),
  }
}

function hospital(h: HospitalView): Hospital {
  const o = h.organization
  const labels = h.specialties.map((s) => SPECIALTY_LABEL[s] ?? s)
  return {
    id: h.hospitalId,
    code: initials(o.name),
    name: o.name,
    address: o.address ?? '',
    district: '',
    location: geo(o.location),
    rank: '',
    gate: '',
    hotline: o.contactPhones[0] ?? '',
    contactName: '',
    specialties: labels,
    capabilities: labels,
    updateChannel: h.notificationChannel === 'WEB_APP' ? 'WEB' : 'API',
    apiTokenDays: null,
    activation: 'ACTIVE',
    contacts: o.contactPhones.map((v, i) => ({
      label: i === 0 ? 'Đường dây cấp cứu' : 'Điện thoại',
      value: v,
    })),
    updatedAt: h.capacity?.reportedAt ?? '',
    updatedBy: '',
  }
}

function capacity(db: Db, raw: Raw, hospitalId: string, reports: CapacityReportView[]) {
  const latest = reports[0]
  for (const r of latest?.resources ?? []) {
    const t = raw.resourceTypes.find((x) => x.resourceTypeId === r.resourceTypeId)
    const f: Facility = {
      // ICU beds keep the ":hscc" suffix the hospital view looks for.
      id: `${hospitalId}:${r.resourceTypeId === 'ICU_BED' ? 'hscc' : r.resourceTypeId}`,
      hospitalId,
      name: t?.name ?? r.resourceTypeId,
      short: (t?.name ?? r.resourceTypeId).replace(/^(Giường|Phòng|Máy)\s+/, ''),
      group: t?.category ?? 'EQUIPMENT',
      total: r.totalCapacity ?? 0,
      forRecommendation: true,
      state: r.operationalStatus === 'UNAVAILABLE' ? 'PAUSED' : 'IN_USE',
      specialties: [],
      updatedAt: latest.reportedAt,
      updatedBy: '',
    }
    db.facilities.push(f)
  }
  const facilityId = (type: string) => `${hospitalId}:${type === 'ICU_BED' ? 'hscc' : type}`
  for (const r of reports)
    db.reports.push({
      id: r.reportId,
      hospitalId,
      at: r.reportedAt,
      by:
        db.accounts.find((a) => a.id === r.reporterId)?.name ??
        (r.sourceType === 'API' ? 'Hệ thống bệnh viện' : 'Nhân viên bệnh viện'),
      load: LOAD[r.workloadLevel],
      available: Object.fromEntries(
        r.resources
          .filter((x) => x.availableCount != null)
          .map((x) => [facilityId(x.resourceTypeId), x.availableCount!]),
      ),
      note: r.note ?? '',
      change: `Bản ${r.versionNo}`,
    } satisfies ReceptionReport)
}

// ---------- Units ----------

function addUnit(db: Db, raw: Raw, u: UnitView) {
  raw.units.set(u.unitId, u)
  if (!db.ambulances.some((a) => a.id === u.ambulanceId))
    db.ambulances.push({
      id: u.ambulanceId,
      plate: u.plateNumber,
      type: VEHICLE[u.vehicleType],
      stationId: u.stationId,
      model: '',
      equipment: [],
      readiness: 'READY',
      lastServiceAt: '',
      nextServiceAt: '',
      updatedAt: '',
      history: [],
    } satisfies Ambulance)
  const role = (r: string) =>
    u.crew.find((m) => m.role === r && !m.clockedOutAt) ?? u.crew.find((m) => m.role === r)
  for (const m of u.crew) account(db, { ...m, orgId: u.stationId })
  db.crews.push({
    id: `crew-${u.unitId}`,
    name: `Kíp ${u.unitCode}`,
    stationId: u.stationId,
    doctorId: role('DOCTOR')?.userId ?? null,
    nurseId: role('NURSE')?.userId ?? null,
    driverId: role('DRIVER')?.userId ?? null,
    createdBy: '',
  })
  const onShift = Date.parse(u.shiftStartAt) <= Date.now() && Date.now() < Date.parse(u.shiftEndAt)
  if (onShift)
    db.stationShifts.push({
      id: `shift-${u.unitId}`,
      stationId: u.stationId,
      date: shiftDate(),
      slot: currentSlot(),
      unitIds: [u.unitId],
    })
  for (const m of u.crew as DutyMember[])
    if (m.clockedInAt && !m.clockedOutAt)
      db.clockIns.push({
        userId: m.userId,
        date: shiftDate(),
        slot: currentSlot(),
        inAt: m.clockedInAt,
        outAt: null,
        mode: 'ROSTERED',
      })
  const st = db.stations.find((s) => s.id === u.stationId)
  db.units.push({
    id: u.unitId,
    code: u.unitCode,
    stationId: u.stationId,
    ambulanceId: u.ambulanceId,
    crewId: `crew-${u.unitId}`,
    status:
      u.availabilityStatus === 'AVAILABLE'
        ? 'AVAILABLE'
        : u.availabilityStatus === 'OFF_DUTY'
          ? 'OFFLINE'
          : u.availabilityStatus === 'ON_MISSION'
            ? 'DISPATCHED'
            : 'AWAITING_CHECK',
    position: geo(u.location, st?.location),
    positionAt: u.availabilityUpdatedAt ?? new Date().toISOString(),
    positionLabel: st ? `Tại ${st.name}` : '',
    currentOrderId: null,
    returnRoute: null,
  } satisfies Unit)
}

/** Travel estimate shown while a unit drives (no GPS feed yet: the position is interpolated). */
function route(from: LatLng, to: LatLng, startedAt: string, purpose: Route['purpose']): Route {
  const km = distanceKm(from, to)
  const eta = etaMinutes(km)
  return {
    from,
    to,
    startedAt,
    durationSec: eta * 60,
    etaMinutes: eta,
    distanceKm: Math.round(km * 10) / 10,
    purpose,
  }
}

// ---------- Cases ----------

function incident(c: CaseView | CaseListItem, calls: CallView[], dispatcherName: string): Incident {
  const full = 'version' in c ? c : null
  const r = full?.reported
  const call = calls[0]
  return {
    id: c.caseCode,
    priority: P(c.priority),
    title: complaintName(c.complaintCode) || r?.reason || 'Ca mới',
    reason: r?.reason ?? '',
    complaintCode: c.complaintCode,
    breathing: r?.breathing ?? null,
    conscious: r?.consciousness ?? null,
    severeBleeding: r?.severeBleeding ?? null,
    criteria: full?.criteria.map((x) => x.code) ?? [],
    priorityOverrideReason: full?.priorityOverrideReason ?? null,
    callActive: calls.some((x) => !x.endedAt),
    adviceGiven: calls.find((x) => x.adviceGiven)?.adviceGiven ?? null,
    // Database v1.3 has no symptom column: the intake form keeps symptoms in reported_reason.
    symptoms: r?.reason ?? '',
    hazards: full?.location?.note ?? '',
    address: full?.location?.address ?? ('incidentAddress' in c ? (c.incidentAddress ?? '') : ''),
    location: geo(
      full?.location
        ? { latitude: full.location.latitude!, longitude: full.location.longitude! }
        : null,
    ),
    callerName: call?.callerName ?? '',
    callerPhone: call?.callerPhone ?? '',
    callerRelation: call?.callerRelation ? (RELATION_LABEL[call.callerRelation] ?? '') : '',
    estimatedPatients: r?.patientCount || 1,
    status: c.status === 'CLOSED' ? 'CLOSED' : c.status === 'CANCELLED' ? 'CANCELLED' : 'OPEN',
    createdAt: c.createdAt,
    createdBy: dispatcherName,
    calls: calls.map((x) => ({ id: x.callId, at: x.startedAt, by: dispatcherName })),
    aiTriage: null,
    dispatcherNote: full?.dispatcherNote ?? '',
    cancelReason: c.status === 'CANCELLED' && full?.outcome ? full.outcome : null,
    cancelNote: null,
    closedAt: c.closedAt,
    closeNote: null,
  }
}

function vitalsOf(r: CareRecordView, by: string): Vitals | null {
  if (
    r.heartRate == null &&
    r.spo2 == null &&
    r.systolicBp == null &&
    r.respiratoryRate == null &&
    !r.consciousnessLevel
  )
    return null
  return {
    at: r.occurredAt,
    bp: r.systolicBp != null ? `${r.systolicBp}/${r.diastolicBp ?? '?'}` : '—',
    pulse: r.heartRate ?? 0,
    spo2: r.spo2 ?? 0,
    rr: r.respiratoryRate ?? 0,
    avpu: r.consciousnessLevel ?? 'ALERT',
    temp: r.temperature ?? 0,
    by,
  }
}

type CaseBundle = {
  c: CaseView
  orders: OrderView[]
  encounters: EncounterView[]
  requests: ReceivingRequestView[]
  calls: CallView[]
}

async function caseBundle(
  caseId: string,
  role: string,
  mission: MissionView | null,
): Promise<CaseBundle | null> {
  const c = await tryGet<CaseView | null>(`/cases/${caseId}`, null)
  if (!c) return null
  const [orders, encounters, requests, calls] = await Promise.all([
    role === 'DISPATCHER' || role === 'STATION'
      ? tryGet<OrderView[]>(`/cases/${caseId}/orders`, [])
      : Promise.resolve(mission && mission.order.caseId === caseId ? [mission.order] : []),
    tryGet<EncounterView[]>(`/cases/${caseId}/encounters`, []),
    tryGet<ReceivingRequestView[]>(`/cases/${caseId}/receiving-requests`, []),
    role === 'DISPATCHER' ? tryGet<CallView[]>(`/cases/${caseId}/calls`, []) : Promise.resolve([]),
  ])
  return { c, orders, encounters, requests, calls }
}

/** What an order tells about its unit, for roles that may not read units (or a unit since removed). */
const unitOfOrder = (o: OrderView): UnitView => ({
  unitId: o.unitId,
  unitCode: o.unitCode,
  availabilityStatus: 'OFF_DUTY',
  availabilityUpdatedAt: null,
  stationId: o.stationId,
  stationName: '',
  shiftId: '',
  shiftStartAt: o.issuedAt,
  shiftEndAt: o.issuedAt,
  ambulanceId: `ambulance-of-${o.unitId}`,
  plateNumber: o.plateNumber,
  vehicleType: 'ADVANCED',
  location: null,
  crew: [],
})

async function addCase(db: Db, raw: Raw, b: CaseBundle) {
  const { c } = b
  raw.cases.set(c.caseCode, c)
  raw.caseId.set(c.caseCode, c.caseId)
  raw.caseCode.set(c.caseId, c.caseCode)
  raw.calls.set(c.caseCode, b.calls)
  const dispatcher = db.accounts.find((a) => a.id === c.coordinatorId)?.name ?? 'Điều phối viên'
  const inc = incident(c, b.calls, dispatcher)
  db.incidents.push(inc)
  for (const call of b.calls)
    db.calls.push({
      id: call.callId,
      startedAt: call.startedAt,
      endedAt: call.endedAt,
      desk: 'Bàn điều phối',
      by: call.dispatcherId,
      incidentId: inc.id,
    })

  // The fleet lists only units of the shift running now: units of older orders are loaded one by one.
  const missing = [...new Set(b.orders.map((o) => o.unitId))].filter(
    (id) => !db.units.some((u) => u.id === id),
  )
  const loaded = await Promise.all(
    missing.map((id) => tryGet<UnitView | null>(`/units/${id}`, null)),
  )
  missing.forEach((id, i) => {
    const o = b.orders.find((x) => x.unitId === id)!
    addUnit(db, raw, loaded[i] ?? unitOfOrder(o))
  })

  const arrived = (o: OrderView) =>
    b.requests.some(
      (r) =>
        r.arrivedAt &&
        b.encounters.find((e) => e.patientLabel === r.patientLabel)?.orderId === o.orderId &&
        r.status !== 'CANCELLED',
    )
  for (const o of b.orders) {
    raw.orders.set(o.orderId, o)
    const enc = b.encounters.find((e) => e.orderId === o.orderId)
    const u = db.units.find((x) => x.id === o.unitId)
    const req = enc
      ? b.requests
          .filter(
            (r) =>
              r.patientLabel === enc.patientLabel &&
              r.status !== 'CANCELLED' &&
              r.status !== 'DECLINED',
          )
          .at(-1)
      : undefined
    const h = req ? db.hospitals.find((x) => x.id === req.hospitalId) : undefined
    const from = u?.position ?? inc.location
    const status = orderStatus(o.status, arrived(o))
    const r =
      status === 'EN_ROUTE' && (o.departedAt || o.acknowledgedAt)
        ? route(from, inc.location, (o.departedAt ?? o.acknowledgedAt)!, 'SCENE')
        : status === 'TRANSPORTING' && h
          ? route(inc.location, h.location, o.leftSceneAt ?? new Date().toISOString(), 'HOSPITAL')
          : null
    const crew = db.crews.find((x) => x.id === u?.crewId)
    db.orders.push({
      id: o.orderId,
      incidentId: inc.id,
      unitId: o.unitId,
      status,
      note: '',
      createdAt: o.issuedAt,
      createdBy: dispatcher,
      acceptedAt: o.acknowledgedAt,
      acceptedBy:
        o.acknowledgedAt && crew
          ? ([crew.doctorId, crew.nurseId, crew.driverId].filter(Boolean) as string[])
          : [],
      arrivedAt: o.arrivedAt,
      departedAt: o.leftSceneAt,
      atHospitalAt: req?.arrivedAt ?? null,
      completedAt: o.completedAt,
      route: r,
      supersedesId: o.replacesOrderId,
      supersededById: b.orders.find((x) => x.replacesOrderId === o.orderId)?.orderId ?? null,
      reason: null,
      outcome: enc?.disposition ? (OUTCOME_OF[enc.disposition] ?? null) : null,
      outcomeBy: null,
    } satisfies DispatchOrder)
    if (u && ACTIVE_ORDER.has(o.status)) {
      u.currentOrderId = o.orderId
      u.status =
        (
          {
            SENT: 'DISPATCHED',
            EN_ROUTE: 'DISPATCHED',
            ON_SCENE: 'ON_SCENE',
            TRANSPORTING: 'TRANSPORTING',
            AT_HOSPITAL: 'TRANSPORTING',
          } as Record<string, UnitStatus>
        )[status] ?? 'DISPATCHED'
      if (r) {
        const t = Math.min(1, (Date.now() - Date.parse(r.startedAt)) / (r.durationSec * 1000))
        u.position = pointAlong(routePath(r.from, r.to), t)
        u.positionLabel =
          r.purpose === 'SCENE' ? 'Đang đến hiện trường' : `→ ${h?.name ?? 'bệnh viện'}`
      } else if (status === 'ON_SCENE') {
        u.position = inc.location
        u.positionLabel = 'Tại hiện trường'
      } else if (status === 'AT_HOSPITAL' && h) {
        u.position = h.location
        u.positionLabel = `Tại ${h.name}`
      }
    } else if (u && o.status === 'COMPLETED' && !u.currentOrderId) u.status = 'RETURNING'
  }

  await Promise.all(
    b.encounters.map(async (e) => {
      raw.encounters.set(patientId(inc.id, e.patientLabel), e)
      const records = await tryGet<CareRecordView[]>(
        `/cases/${c.caseId}/encounters/${encodeURIComponent(e.patientLabel)}/care-records`,
        [],
      )
      const order = b.orders.find((o) => o.orderId === e.orderId)
      const req = b.requests
        .filter(
          (r) =>
            r.patientLabel === e.patientLabel &&
            r.status !== 'CANCELLED' &&
            r.status !== 'DECLINED',
        )
        .at(-1)
      const by = (r: CareRecordView) =>
        db.accounts.find((a) => a.id === (r.doctorId ?? r.nurseId))?.displayName ?? 'Kíp xe'
      const vitalsLog = records
        .map((r) => vitalsOf(r, by(r)))
        .filter((v): v is Vitals => !!v)
        .sort((x, y) => y.at.localeCompare(x.at))
      const care: CareEntry[] = records
        .filter((r) => r.intervention || r.observation)
        .map((r) => ({
          id: r.recordId,
          at: r.occurredAt,
          text: r.intervention || r.observation || '',
          by: by(r),
        }))
        .sort((x, y) => y.at.localeCompare(x.at))
      const colour = { RED: 'P1', YELLOW: 'P2', GREEN: 'P3', BLACK: 'P4' } as const
      db.patients.push({
        id: patientId(inc.id, e.patientLabel),
        incidentId: inc.id,
        label: e.patientLabel,
        name: null,
        age: e.estimatedAge,
        sex: null,
        summary: e.provisionalDiagnosis ?? e.physicalDescription ?? '',
        history: '',
        priority: e.sceneTriageColor ? colour[e.sceneTriageColor] : inc.priority,
        verified: true,
        unitId: order?.unitId ?? null,
        hospitalId: req?.hospitalId ?? null,
        vitals: vitalsLog[0] ?? null,
        vitalsLog,
        care,
        outcome: e.disposition ? (OUTCOME_OF[e.disposition] ?? null) : null,
      } satisfies Patient)
    }),
  )
  await Promise.all(b.requests.map((r) => addRequest(db, raw, r, inc.id)))
}

async function addRequest(db: Db, raw: Raw, r: ReceivingRequestView, code: string) {
  raw.requests.set(r.requestId, r)
  const enc = raw.encounters.get(patientId(code, r.patientLabel))
  const [messages, handover] = await Promise.all([
    tryGet<MessageView[]>(`/receiving-requests/${r.requestId}/messages`, []),
    tryGet<HandoverView | null>(`/receiving-requests/${r.requestId}/handover`, null),
  ])
  const name = (id: string | null) => db.accounts.find((a) => a.id === id)?.displayName ?? ''
  const crewIds = new Set(db.crews.flatMap((c) => [c.doctorId, c.nurseId, c.driverId]))
  const type = (id: string) => raw.resourceTypes.find((t) => t.resourceTypeId === id)?.name ?? id
  db.notices.push({
    id: r.requestId,
    incidentId: code,
    patientId: patientId(code, r.patientLabel),
    hospitalId: r.hospitalId,
    orderId: enc?.orderId ?? '',
    sentAt: r.createdAt,
    sentBy: name(r.senderId) || 'Bác sĩ kíp',
    openedAt: r.acknowledgedAt,
    status: NOTICE_STATUS[r.status],
    withdrawnAt:
      r.status === 'CANCELLED' || r.status === 'DECLINED' ? (r.closedAt ?? r.createdAt) : null,
    withdrawReason: r.cancelReason ?? r.responseNote,
    handedOverAt: r.status === 'CLOSED' ? r.closedAt : null,
    etaAt: r.eta ?? r.createdAt,
    summary: enc?.provisionalDiagnosis ?? enc?.physicalDescription ?? '',
    history: '',
    prepare: r.requiredResources.map(type),
    messages: messages.map((m) => ({
      id: `${r.requestId}:${m.messageNo}`,
      at: m.sentAt,
      from: crewIds.has(m.authorId) || m.authorId === r.senderId ? 'CREW' : 'HOSPITAL',
      author: name(m.authorId) || (m.authorId === raw.me.userId ? raw.me.fullName : ''),
      text: m.content,
    })),
  } satisfies ReceivingNotice)
  if (handover) {
    raw.handovers.set(handover.handoverId, handover)
    db.handovers.push({
      id: handover.handoverId,
      noticeId: r.requestId,
      incidentId: code,
      patientId: patientId(code, r.patientLabel),
      status: handover.status,
      handoverAt: handover.handoverTime,
      condition: handover.patientCondition,
      summary: (handover.summary ?? '').split(NOTE_MARK)[0].replace(/\nNgười nhận: .*$/, ''),
      note: (handover.summary ?? '').split(NOTE_MARK)[1] ?? null,
      doctorName: name(handover.doctorId) || 'Bác sĩ kíp',
      doctorSignedAt: handover.doctorSignedAt,
      receiverName:
        handover.receiverName ??
        /\nNgười nhận: (.*)$/.exec((handover.summary ?? '').split(NOTE_MARK)[0])?.[1] ??
        null,
      receivedBy: handover.receivedById
        ? name(handover.receivedById) || handover.receiverName
        : null,
      receivedAt: handover.receivedAt,
      disputeNote: null,
    } satisfies Handover)
  }
}

// ---------- Build ----------

async function build(): Promise<Snapshot> {
  const me = await be.get<UserProfile>('/account/me')
  setSessionUser(me.userId)
  const role = ROLE[me.role]
  const db = emptyDb()
  const raw: Raw = {
    me,
    cases: new Map(),
    caseId: new Map(),
    caseCode: new Map(),
    orders: new Map(),
    encounters: new Map(),
    requests: new Map(),
    handovers: new Map(),
    calls: new Map(),
    units: new Map(),
    mission: null,
    resourceTypes: [],
  }
  account(db, { ...me, accountStatus: me.passwordChangeRequired ? 'PENDING_ACTIVATION' : 'ACTIVE' })

  const [hospitals, types, stations] = await Promise.all([
    tryGet<HospitalView[]>('/hospitals', []),
    tryGet<ResourceType[]>('/hospital-resource-types', []),
    role === 'DISPATCHER' || role === 'STATION' || role === 'ADMIN'
      ? tryGet<StationView[]>('/stations', [])
      : Promise.resolve([]),
  ])
  raw.resourceTypes = types
  db.stations = stations.map(station)
  db.hospitals = hospitals.map(hospital)

  if (role === 'ADMIN') {
    const users = await tryGet<Page<UserView>>('/admin/users?size=500', {
      items: [],
      page: 0,
      size: 0,
      totalItems: 0,
      totalPages: 0,
    })
    for (const u of users.items) account(db, u)
  }
  if (role === 'STATION' && me.orgId)
    for (const u of await tryGet<UserView[]>(`/stations/${me.orgId}/personnel`, [])) account(db, u)

  // Capacity: history for the screens that show it, the latest report for everyone else.
  await Promise.all(
    hospitals.map(async (h) => {
      const history =
        role === 'DISPATCHER' ||
        role === 'ADMIN' ||
        (role === 'HOSPITAL' && me.orgId === h.hospitalId)
      const reports = history
        ? (
            await tryGet<Page<CapacityReportView>>(
              `/hospitals/${h.hospitalId}/capacity-reports?size=20`,
              { items: [] } as unknown as Page<CapacityReportView>,
            )
          ).items
        : [
            await tryGet<CapacityReportView | null>(`/hospitals/${h.hospitalId}/capacity`, null),
          ].filter((x): x is CapacityReportView => !!x)
      capacity(db, raw, h.hospitalId, reports)
    }),
  )

  if (role === 'DISPATCHER')
    for (const u of await tryGet<UnitView[]>('/fleet', [])) addUnit(db, raw, u)
  if (role === 'STATION' && me.orgId) {
    const [units, ambulances] = await Promise.all([
      tryGet<UnitView[]>(
        `/stations/${me.orgId}/units?from=${new Date(Date.now() - 86_400_000).toISOString()}&to=${new Date(Date.now() + 86_400_000).toISOString()}`,
        [],
      ),
      tryGet<AmbulanceView[]>(`/stations/${me.orgId}/ambulances`, []),
    ])
    for (const u of units) addUnit(db, raw, u)
    for (const a of ambulances)
      if (!db.ambulances.some((x) => x.id === a.ambulanceId))
        db.ambulances.push({
          id: a.ambulanceId,
          plate: a.plateNumber,
          type: VEHICLE[a.vehicleType],
          stationId: a.stationId,
          model: '',
          equipment: a.equipment,
          readiness:
            a.vehicleStatus === 'IN_SERVICE'
              ? 'READY'
              : a.vehicleStatus === 'MAINTENANCE'
                ? 'MAINTENANCE'
                : 'BROKEN',
          lastServiceAt: '',
          nextServiceAt: '',
          updatedAt: '',
          history: [],
        })
  }

  if (role === 'DISPATCHER') {
    const page = await tryGet<Page<CaseListItem>>('/cases?size=100', {
      items: [],
      page: 0,
      size: 0,
      totalItems: 0,
      totalPages: 0,
    })
    const full = page.items.filter(
      (c) => (c.status !== 'CLOSED' && c.status !== 'CANCELLED') || watched.has(c.caseCode),
    )
    const bundles = await Promise.all(full.map((c) => caseBundle(c.caseId, role, null)))
    for (const b of bundles) if (b) await addCase(db, raw, b)
    for (const c of page.items)
      if (!raw.cases.has(c.caseCode)) {
        raw.caseId.set(c.caseCode, c.caseId)
        raw.caseCode.set(c.caseId, c.caseCode)
        db.incidents.push(incident(c, [], 'Điều phối viên'))
      }
  }

  if (CREW.has(role)) {
    const mission = await tryGet<MissionView | null>('/crew/mission', null)
    raw.mission = mission
    if (mission) {
      const u = mission.unit
      const members: DutyMember[] = [
        ...(u.doctorId ? [{ userId: u.doctorId, role: 'DOCTOR' as const }] : []),
        ...u.nurseIds.map((id) => ({ userId: id, role: 'NURSE' as const })),
        ...(u.driverId ? [{ userId: u.driverId, role: 'DRIVER' as const }] : []),
      ].map((m) => ({
        ...m,
        fullName: m.userId === me.userId ? me.fullName : (ROLE_WORD[m.role] ?? ''),
        clockedInAt: mission.order.issuedAt,
        clockedOutAt: null,
      }))
      for (const m of members) if (m.userId !== me.userId) placeholder(db, m.userId, m.role)
      addUnit(db, raw, {
        unitId: u.unitId,
        unitCode: u.unitCode,
        availabilityStatus: u.status,
        availabilityUpdatedAt: null,
        stationId: u.stationId,
        stationName: '',
        shiftId: '',
        shiftStartAt: u.shiftStartAt,
        shiftEndAt: u.shiftEndAt,
        ambulanceId: u.ambulanceId,
        plateNumber: u.plateNumber,
        vehicleType: u.vehicleType,
        location: u.location,
        crew: members,
      })
      const b = await caseBundle(mission.order.caseId, role, mission)
      if (b) await addCase(db, raw, b)
    }
  }

  if (role === 'HOSPITAL' && me.orgId) {
    const inbox = await tryGet<ReceivingRequestView[]>(
      `/hospitals/${me.orgId}/receiving-requests`,
      [],
    )
    for (const r of inbox) {
      let code = raw.caseCode.get(r.caseId)
      if (!code) {
        const b = await caseBundle(r.caseId, role, null)
        if (b) {
          await addCase(db, raw, { ...b, requests: [] })
          code = b.c.caseCode
        }
      }
      if (!code) {
        // Hospital staff may not read the case yet: show what the request carries.
        code = r.caseId.slice(-6).toUpperCase()
        raw.caseCode.set(r.caseId, code)
        raw.caseId.set(code, r.caseId)
        db.incidents.push(
          incident(
            {
              caseId: r.caseId,
              caseCode: code,
              status: 'TRANSPORTING',
              priority: null,
              complaintCode: null,
              incidentAddress: '',
              createdAt: r.createdAt,
              closedAt: null,
            },
            [],
            '',
          ),
        )
      }
      if (!raw.requests.has(r.requestId)) await addRequest(db, raw, r, code)
    }
  }
  return { db, raw, at: Date.now() }
}

let current: { at: number; promise: Promise<Snapshot> } | null = null

/** The latest snapshot, rebuilt when older than `maxAgeMs` (screens poll every 1–5 s). */
export function snapshot(maxAgeMs = 1500): Promise<Snapshot> {
  if (!current || Date.now() - current.at > maxAgeMs) {
    const promise = build()
    current = { at: Date.now(), promise }
    promise.catch(() => current?.promise === promise && (current = null))
  }
  return current.promise
}

/** Drops the snapshot after a write so the next read shows the change. */
export const invalidate = () => {
  current = null
}

/** Case UUID for a case code (or the UUID itself). */
export async function caseUuid(code: string) {
  const s = await snapshot()
  const id = s.raw.caseId.get(code)
  if (id) return id
  if (/^[0-9a-f-]{36}$/i.test(code)) return code
  const found = await tryGet<Page<CaseListItem>>(`/cases?query=${encodeURIComponent(code)}`, {
    items: [],
  } as unknown as Page<CaseListItem>)
  const hit = found.items.find((c) => c.caseCode === code)
  if (!hit) throw Object.assign(new Error(`Không tìm thấy ca #${code}.`), { status: 404 })
  return hit.caseId
}
