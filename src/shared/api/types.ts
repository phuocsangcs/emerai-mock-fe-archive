// Domain model shared by the frontend and the mock backend. Names follow the ERD
// (USER, STATION, AMBULANCE, AMBULANCE CREW, DUTY SHIFT, EMERGENCY CASE, DISPATCH ORDER,
// HOSPITAL, RECEPTION REPORT, RECEIVING REQUEST, AUDIT RECORD). Times are ISO-8601 strings.

export type Priority = 'P1' | 'P2' | 'P3' | 'P4'
export type LatLng = { lat: number; lng: number }

// ---------- Accounts ----------

export type Role = 'DISPATCHER' | 'DOCTOR' | 'NURSE' | 'DRIVER' | 'HOSPITAL' | 'STATION' | 'ADMIN'
export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'DISABLED'
export type PersonnelStatus = 'ON_SHIFT' | 'OFF_SHIFT' | 'LEAVE' | 'INCOMPLETE'

export type Account = {
  id: string
  username: string
  name: string
  /** Name with title as shown on crew screens: "BS. Trần Minh". */
  displayName: string
  role: Role
  /** CENTER for dispatch-centre staff and admins. */
  unitType: 'CENTER' | 'STATION' | 'HOSPITAL'
  unitId: string | null
  email: string
  phone: string
  status: AccountStatus
  failedAttempts: number
  lastLoginAt: string | null
  createdAt: string
  createdBy: string
  /** Position inside the unit: "Trưởng ca", "Điều phối khoa Cấp cứu"... */
  position: string
  certificate: { name: string; expiresAt: string } | null
  licenseNo: string | null
  personnelStatus: PersonnelStatus
  leaveUntil: string | null
  mustChangePassword: boolean
}

/** The signed-in user as returned by the auth API. */
export type SessionUser = Pick<Account, 'id' | 'username' | 'name' | 'displayName' | 'role' | 'unitType' | 'unitId' | 'email' | 'position'> & {
  unitName: string
  lastLoginAt: string | null
}

export type LoginSession = { id: string; userId: string; device: string; ip: string; startedAt: string; active: boolean; current?: boolean }

// ---------- Resources ----------

export type Station = {
  id: string
  code: string
  name: string
  address: string
  location: LatLng
  phone: string
  coverage: string
  coverageRadiusKm: number
  openedAt: string
  status: 'ACTIVE' | 'SUSPENDED'
  leadDoctor: string
  updatedAt: string
  updatedBy: string
  contacts: { label: string; value: string }[]
}

export type AmbulanceType = 'ALS' | 'BLS'
export type Readiness = 'READY' | 'MAINTENANCE' | 'BROKEN'

export type Ambulance = {
  id: string
  plate: string
  type: AmbulanceType
  stationId: string
  model: string
  equipment: string[]
  readiness: Readiness
  lastServiceAt: string
  nextServiceAt: string
  updatedAt: string
  history: { at: string; status: string; note: string }[]
}

export type Crew = { id: string; name: string; stationId: string; doctorId: string | null; nurseId: string | null; driverId: string | null; createdBy: string }

export type UnitStatus =
  | 'AVAILABLE'
  | 'DISPATCHED'
  | 'ON_SCENE'
  | 'TRANSPORTING'
  | 'RETURNING'
  | 'AWAITING_CHECK'
  | 'FORCE_MAJEURE'
  | 'OFFLINE'

/** A dispatchable unit: one ready ambulance paired with one complete crew. */
export type Unit = {
  id: string
  code: string
  stationId: string
  ambulanceId: string
  crewId: string
  status: UnitStatus
  position: LatLng
  positionAt: string
  positionLabel: string
  currentOrderId: string | null
  /** Trip back to the station after an order ends. */
  returnRoute: Route | null
}

export type ShiftSlot = 1 | 2 | 3
export const SHIFT_HOURS: Record<ShiftSlot, [number, number]> = { 1: [6, 14], 2: [14, 22], 3: [22, 6] }

export type StationShift = { id: string; stationId: string; date: string; slot: ShiftSlot; unitIds: string[] }
export type CenterShift = { id: string; date: string; slot: ShiftSlot; desk: string; members: { userId: string; duty: 'LEAD' | 'MAIN' | 'SUB' }[] }
export type ClockIn = { userId: string; date: string; slot: ShiftSlot; inAt: string; outAt: string | null; mode: 'ROSTERED' | 'AD_HOC' }

// ---------- Cases and dispatch ----------

export type IncidentStatus = 'OPEN' | 'CLOSED' | 'CANCELLED'
/** Derived from the orders of an open incident. */
export type IncidentPhase = 'AWAITING_DISPATCH' | 'DISPATCHED' | 'ON_SCENE' | 'TRANSPORTING' | 'AWAITING_CLOSE' | 'CLOSED' | 'CANCELLED'

export type Breathing = 'NORMAL' | 'ABNORMAL' | 'NOT_BREATHING' | 'UNKNOWN'
export type YesNoUnknown = 'YES' | 'NO' | 'UNKNOWN'

export type Incident = {
  id: string
  priority: Priority
  title: string
  /** Caller's own words (reported_reason). */
  reason: string
  /** chief_complaint code, e.g. "CHE". */
  complaintCode: string | null
  /** The basic questions of the protocol (reported_breathing, reported_consciousness, reported_severe_bleeding). */
  breathing: Breathing | null
  conscious: YesNoUnknown | null
  severeBleeding: YesNoUnknown | null
  /** Confirmed triage_criterion codes (case_criterion). */
  criteria: string[]
  /** Required when the level is less urgent than the criteria floor (rule R8). */
  priorityOverrideReason: string | null
  /** The call that created the case is still connected. */
  callActive: boolean
  /** Phone advice given (call_session.advice_given), used when the case is closed as advice only. */
  adviceGiven: string | null
  symptoms: string
  hazards: string
  address: string
  location: LatLng
  callerName: string
  callerPhone: string
  callerRelation: string
  estimatedPatients: number
  status: IncidentStatus
  createdAt: string
  createdBy: string
  calls: { id: string; at: string; by: string }[]
  aiTriage: { category: string; specialty: string; priority: Priority; confidence: number; decision: 'ACCEPTED' | 'EDITED' | 'REJECTED' } | null
  dispatcherNote: string
  cancelReason: string | null
  cancelNote: string | null
  closedAt: string | null
  closeNote: string | null
}

/** AVPU scale (care_record.consciousness_level). */
export type Avpu = 'ALERT' | 'VOICE' | 'PAIN' | 'UNRESPONSIVE'
/** One set of vital signs (care_record); `by` is who recorded it. */
export type Vitals = { at: string; bp: string; pulse: number; spo2: number; rr: number; avpu: Avpu; temp: number; by?: string }
export type CareEntry = { id: string; at: string; text: string; by: string }
export type MissionOutcome = 'HANDED_OVER' | 'TREATED_ON_SCENE' | 'NO_PATIENT' | 'REFUSED' | 'DECEASED'

export type Patient = {
  id: string
  incidentId: string
  label: string
  name: string | null
  age: number | null
  sex: 'M' | 'F' | null
  summary: string
  history: string
  priority: Priority
  verified: boolean
  unitId: string | null
  hospitalId: string | null
  /** Latest set, the one shown by default. */
  vitals: Vitals | null
  /** Every set recorded for this patient, newest first. */
  vitalsLog: Vitals[]
  care: CareEntry[]
  outcome: MissionOutcome | null
}

export type OrderStatus = 'SENT' | 'EN_ROUTE' | 'ON_SCENE' | 'TRANSPORTING' | 'AT_HOSPITAL' | 'COMPLETED' | 'SUPERSEDED' | 'CANCELLED'

export type Route = {
  from: LatLng
  to: LatLng
  startedAt: string
  /** Simulated travel time (already sped up for the demo). */
  durationSec: number
  /** Travel time as shown to users, in real minutes. */
  etaMinutes: number
  distanceKm: number
  purpose: 'SCENE' | 'HOSPITAL' | 'STATION'
}

export type DispatchOrder = {
  id: string
  incidentId: string
  unitId: string
  status: OrderStatus
  note: string
  createdAt: string
  createdBy: string
  acceptedAt: string | null
  /** Accounts of the crew members who confirmed the order. The unit sets off when all three have. */
  acceptedBy: string[]
  arrivedAt: string | null
  departedAt: string | null
  atHospitalAt: string | null
  completedAt: string | null
  route: Route | null
  supersedesId: string | null
  supersededById: string | null
  reason: string | null
  outcome: MissionOutcome | null
  outcomeBy: string | null
}

export type ReplacementRequest = {
  id: string
  orderId: string
  unitId: string
  reason: string
  locationLabel: string
  needsHelp: boolean
  at: string
  by: string
  status: 'PENDING' | 'RESOLVED'
  replacementOrderId: string | null
}

// ---------- Hospitals ----------

export type HospitalLoad = 'NORMAL' | 'BUSY' | 'OVERLOADED' | 'SUSPENDED'

export type Hospital = {
  id: string
  code: string
  name: string
  address: string
  district: string
  location: LatLng
  rank: string
  gate: string
  hotline: string
  contactName: string
  specialties: string[]
  capabilities: string[]
  updateChannel: 'WEB' | 'API'
  apiTokenDays: number | null
  activation: 'ACTIVE' | 'PENDING'
  contacts: { label: string; value: string }[]
  updatedAt: string
  updatedBy: string
}

export type FacilityGroup = 'BED' | 'ROOM' | 'EQUIPMENT'
export type Facility = {
  id: string
  hospitalId: string
  name: string
  short: string
  group: FacilityGroup
  total: number
  forRecommendation: boolean
  state: 'IN_USE' | 'PAUSED' | 'RETIRED'
  specialties: string[]
  updatedAt: string
  updatedBy: string
}

export type ReceptionReport = {
  id: string
  hospitalId: string
  at: string
  by: string
  load: HospitalLoad
  available: Record<string, number>
  note: string
  change: string
}

export type NoticeStatus = 'SENT' | 'OPENED' | 'WITHDRAWN' | 'HANDED_OVER'
export type NoticeMessage = { id: string; at: string; from: 'CREW' | 'HOSPITAL'; author: string; text: string }

/** RECEIVING REQUEST: the pre-arrival notice a crew sends to the chosen hospital. */
export type ReceivingNotice = {
  id: string
  incidentId: string
  patientId: string
  hospitalId: string
  orderId: string
  sentAt: string
  sentBy: string
  openedAt: string | null
  status: NoticeStatus
  withdrawnAt: string | null
  withdrawReason: string | null
  handedOverAt: string | null
  etaAt: string
  summary: string
  history: string
  prepare: string[]
  messages: NoticeMessage[]
}

/** HANDOVER: the crew doctor signs, then the hospital signs for the patient or disputes. */
export type PatientCondition = 'STABLE' | 'IMPROVED' | 'UNCHANGED' | 'DETERIORATED' | 'CRITICAL' | 'DECEASED'
export type Handover = {
  id: string
  noticeId: string
  incidentId: string
  patientId: string
  status: 'PENDING' | 'COMPLETED' | 'DISPUTED'
  handoverAt: string
  condition: PatientCondition
  summary: string
  /** Anything else the crew wants the hospital to know (belongings, family, documents…). */
  note: string | null
  doctorName: string
  doctorSignedAt: string
  receiverName: string | null
  receivedBy: string | null
  receivedAt: string | null
  /** Not in database v1.3 yet: proposed column for the reason of a dispute. */
  disputeNote: string | null
}

// ---------- Admin ----------

export type AuditCategory = 'AUTH' | 'ACCOUNT' | 'CASE' | 'DISPATCH' | 'HOSPITAL' | 'RESOURCE' | 'PATIENT'
export type AuditRecord = {
  id: string
  at: string
  actor: string
  actorId: string | null
  category: AuditCategory
  action: string
  target: string
  ip: string
  result: 'SUCCESS' | 'FAIL' | 'WARN'
}

export type ServiceHealth = { name: string; p95: string; status: 'UP' | 'DEGRADED' | 'DOWN'; series: number[] }
