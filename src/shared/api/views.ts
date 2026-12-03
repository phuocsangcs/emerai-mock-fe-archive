// Response shapes of the API: entities joined with what a screen needs to show.
// The mock backend builds them in mock/views.ts; the Spring backend should return the same.

import type {
  Account,
  Ambulance,
  CareEntry,
  CenterShift,
  Crew,
  DispatchOrder,
  Facility,
  Handover,
  Hospital,
  HospitalLoad,
  Incident,
  IncidentPhase,
  LatLng,
  NoticeMessage,
  Patient,
  Priority,
  ReceivingNotice,
  ReceptionReport,
  ReplacementRequest,
  Role,
  Route,
  ShiftSlot,
  Station,
  Unit,
  Vitals,
} from './types'

export type CrewMemberView = { id: string; name: string; displayName: string; short: string; role: Role; clockedInAt: string | null }

export type UnitView = Unit & {
  plate: string
  type: Ambulance['type']
  stationName: string
  crewName: string
  members: CrewMemberView[]
  order: { id: string; incidentId: string; status: DispatchOrder['status']; priority: Priority } | null
  route: Route | null
  progress: number | null
  remainingMin: number | null
  onShift: boolean
  crewReady: boolean
}

export type IncidentSummary = Incident & {
  phase: IncidentPhase
  orderCount: number
  activeUnits: string[]
  supersededCount: number
  patientCount: number
  verifiedCount: number
  /** "Đang chuyển viện → BV ..." line for queue cards. */
  statusLine: string
  plates: string[]
}

export type OrderView = DispatchOrder & {
  unitCode: string
  plate: string
  stationName: string
  type: Ambulance['type']
  patientLabel: string | null
  patientPriority: Priority | null
  progress: number | null
  remainingMin: number | null
  hospitalName: string | null
}

export type PatientView = Patient & {
  unitCode: string | null
  plate: string | null
  hospitalName: string | null
  orderStatus: DispatchOrder['status'] | null
  notice: Pick<ReceivingNotice, 'id' | 'status' | 'sentAt' | 'openedAt' | 'etaAt'> | null
}

export type IncidentDetail = {
  incident: IncidentSummary
  orders: OrderView[]
  patients: PatientView[]
  timeline: { label: string; at: string | null; detail?: string; state: 'done' | 'current' | 'pending' | 'warning' }[]
}

export type UnitOption = {
  unitId: string
  code: string
  plate: string
  type: Ambulance['type']
  stationName: string
  distanceKm: number
  etaMinutes: number
  recommended: boolean
}

export type CloseCheck = {
  canClose: boolean
  blockers: string[]
  patientsDone: string
  ordersDone: string
  estimate: string
  lines: { label: string; value: string }[]
}

export type DashboardData = {
  incidents: IncidentSummary[]
  units: UnitView[]
  hospitals: HospitalView[]
  stats: { open: number; p1: number; available: number; total: number; emptyStations: number; avgEta: number }
  alerts: { text: string; incidentId: string }[]
}

export type FacilityStatus = { id: string; name: string; short: string; group: Facility['group']; total: number; available: number | null; state: Facility['state']; forRecommendation: boolean; level: 'OK' | 'LOW' | 'NONE' | 'READY' }

export type HospitalView = Hospital & {
  load: HospitalLoad | null
  reportedAt: string | null
  reportedBy: string | null
  stale: boolean
  icuBeds: { available: number; total: number } | null
  facilities: FacilityStatus[]
}

export type HospitalDetail = HospitalView & { reports: ReceptionReport[]; accounts: Pick<Account, 'id' | 'name' | 'position' | 'status'>[]; distanceKm: number }

export type HospitalOption = HospitalView & {
  score: number
  distanceKm: number
  etaMinutes: number
  matched: string[]
  missing: string[]
}

export type StationView = Station & { units: number; available: number; ambulances: number; personnel: number; staffName: string | null }

// ---------- Calls (D-02) ----------

export type ExtractionField =
  | 'callerName'
  | 'callerRelation'
  | 'location'
  | 'hazards'
  | 'reason'
  | 'complaint'
  | 'breathing'
  | 'conscious'
  | 'bleeding'
  | 'symptoms'
  | 'patients'
  | 'criteria'
/** One AI suggestion (ai_suggestion). A later suggestion for the same field replaces the earlier one. */
export type Extraction = { id: string; field: ExtractionField; label: string; value: string; confidence: number; quote: string; at: string }
export type CallView = {
  id: string
  startedAt: string
  endedAt: string | null
  desk: string
  /** Case created from this call, if any. */
  incidentId: string | null
  elapsedSec: number
  /** The AI is still listening and analysing. */
  analysing: boolean
  transcript: { speaker: 'DISPATCHER' | 'CALLER'; text: string }[]
  extractions: Extraction[]
  duplicate: { incidentId: string; title: string; reason: string } | null
  callerPhone: string
  geocoded: { address: string; location: LatLng; accuracyM: number } | null
  matchedRecord: { name: string; age: number; visits: number } | null
}

// ---------- Crew ----------

export type MissionView = {
  order: OrderView
  incident: Incident
  unit: UnitView
  patient: PatientView | null
  incidentPatients: PatientView[]
  /** Every order of the case, newest first (other vehicles included). */
  incidentOrders: OrderView[]
  timeline: IncidentDetail['timeline']
  hospital: HospitalView | null
  notice: ReceivingNotice | null
  replacement: ReplacementRequest | null
  stage: 0 | 1 | 2 | 3 | 4
  geofence: boolean
  /** Distance and ETA from the unit to the scene, before the route starts. */
  toScene: { distanceKm: number; etaMinutes: number }
}

export type CrewHome = {
  unit: UnitView | null
  crew: Crew | null
  shift: { date: string; slot: ShiftSlot; startsInMin: number; inProgress: boolean } | null
  clockedInAt: string | null
  activeOrderId: string | null
  pendingOrderId: string | null
  recent: { incidentId: string; at: string; result: string }[]
}

export type ScheduleDay = { date: string; slot: ShiftSlot | null; unitLabel: string; state: 'DONE' | 'TODAY' | 'UPCOMING' | 'OFF' | 'MISSED'; clockIn: string | null; clockOut: string | null }

// ---------- Hospital ----------

export type NoticeView = ReceivingNotice & {
  priority: Priority
  plate: string
  crewLead: string
  crewNurse: string
  vitals: Patient['vitals']
  vitalsLog: Vitals[]
  care: CareEntry[]
  patientLabel: string
  patient: Pick<Patient, 'label' | 'name' | 'age' | 'sex' | 'history'> | null
  incidentTitle: string
  /** The whole case, as the dispatcher sees it. */
  incident: Incident
  handover: Handover | null
  messages: NoticeMessage[]
  outcomeLabel: string
}

export type HospitalStatusView = { hospital: HospitalView; latest: ReceptionReport | null; history: ReceptionReport[]; facilities: Facility[] }

// ---------- Station ----------

export type StationOps = {
  station: Station
  slot: ShiftSlot
  units: UnitView[]
  replacements: (ReplacementRequest & { incidentId: string; priority: Priority; incidentTitle: string; unitCode: string; plate: string; patientLabel: string | null; options: UnitOption[] })[]
}

export type AmbulanceView = Ambulance & { unitCode: string | null; crewName: string | null; members: CrewMemberView[]; stationName: string }
export type CrewView = Crew & { members: (CrewMemberView & { slot: 'DOCTOR' | 'NURSE' | 'DRIVER'; licenseNo: string | null })[]; complete: boolean; unitCode: string | null; plate: string | null; ambulanceType: Ambulance['type'] | null; ambulanceState: string | null }
export type PersonnelView = Pick<Account, 'id' | 'name' | 'displayName' | 'role' | 'phone' | 'certificate' | 'personnelStatus' | 'leaveUntil' | 'position' | 'licenseNo' | 'status' | 'username' | 'failedAttempts'> & { crewName: string | null }
export type ShiftWeek<T> = { start: string; days: string[]; cells: { date: string; slot: ShiftSlot; items: T[]; warnings: string[] }[]; options: T[] }
export type StationShiftItem = { id: string; code: string; label: string }
export type CenterShiftItem = { id: string; name: string; initials: string; duty: CenterShift['members'][number]['duty'] }

// ---------- Admin ----------

export type AccountView = Omit<Account, 'unitId'> & { unitId: string | null; unitName: string }
export type AccountDetail = AccountView & { sessions: { device: string; startedAt: string; active: boolean }[]; recent: { at: string; action: string; target: string }[]; shiftSummary: string; updatedBy: string }
export type StationDetail = StationView & { fleet: AmbulanceView[]; accounts: Pick<Account, 'id' | 'name' | 'position' | 'status' | 'failedAttempts'>[] }
