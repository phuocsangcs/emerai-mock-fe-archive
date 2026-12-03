// Response and request shapes of the Spring Boot backend (only the fields the frontend uses),
// and the enum translations between the backend (database v1.3) and the frontend model.

import type {
  AmbulanceType,
  AccountStatus,
  HospitalLoad,
  MissionOutcome,
  NoticeStatus,
  OrderStatus,
  PatientCondition,
  Role,
} from '../types'

export type Geo = { latitude: number; longitude: number } | null
export type Page<T> = {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export type BeRole =
  | 'DISPATCHER'
  | 'STATION_MANAGER'
  | 'IT_ADMIN'
  | 'DOCTOR'
  | 'NURSE'
  | 'DRIVER'
  | 'HOSPITAL_PERSONNEL'
export type UserProfile = {
  userId: string
  username: string
  fullName: string
  email: string | null
  phoneNumber: string | null
  staffCode: string | null
  role: BeRole
  orgId: string | null
  orgName: string | null
  passwordChangeRequired: boolean
}
export type UserView = Omit<UserProfile, 'orgName' | 'passwordChangeRequired'> & {
  accountStatus: 'PENDING_ACTIVATION' | 'ACTIVE' | 'LOCKED' | 'DISABLED'
  dutyEligible: boolean
  department: string | null
  position: string | null
}
export type AccessTokenResponse = { accessToken: string; expiresAt: string; user: UserProfile }

export type Organization = {
  orgId: string
  name: string
  address: string | null
  location: Geo
  integrationMode: string
  contactPhones: string[]
}
export type StationView = {
  stationId: string
  organization: Organization
  serviceArea: string | null
  operationalStatus: 'ACTIVE' | 'LIMITED' | 'SUSPENDED'
  statusUpdatedAt: string | null
  availableUnits: number
}
export type DutyMember = {
  userId: string
  fullName: string
  role: BeRole
  clockedInAt: string | null
  clockedOutAt: string | null
}
export type UnitView = {
  unitId: string
  unitCode: string
  availabilityStatus: 'OFF_DUTY' | 'AVAILABLE' | 'ON_MISSION' | 'UNAVAILABLE'
  availabilityUpdatedAt: string | null
  stationId: string
  stationName: string
  shiftId: string
  shiftStartAt: string
  shiftEndAt: string
  ambulanceId: string
  plateNumber: string
  vehicleType: 'BASIC' | 'ADVANCED' | 'NEONATAL'
  location: Geo
  crew: DutyMember[]
}
export type AmbulanceView = {
  ambulanceId: string
  stationId: string
  plateNumber: string
  vehicleType: UnitView['vehicleType']
  vehicleStatus: 'IN_SERVICE' | 'MAINTENANCE' | 'OUT_OF_SERVICE'
  location: Geo
  equipment: string[]
}
export type ShiftView = {
  shiftId: string
  stationId: string
  shiftDate: string
  shiftType: 'DAY' | 'NIGHT' | 'EXTRA'
  startAt: string
  endAt: string
  dispatchers: DutyMember[]
}
export type DutyView = {
  shiftId: string
  stationId: string
  shiftType: string
  startAt: string
  endAt: string
  unitId: string | null
  unitCode: string | null
  clockedInAt: string | null
  clockedOutAt: string | null
}

export type CaseStatus =
  | 'INTAKE'
  | 'AWAITING_DISPATCH'
  | 'DISPATCHED'
  | 'ON_SCENE'
  | 'TRANSPORTING'
  | 'CLOSED'
  | 'CANCELLED'
export type CaseOutcome =
  | 'TRANSPORTED'
  | 'TREATED_ON_SCENE'
  | 'REFUSED_TRANSPORT'
  | 'DECEASED_ON_SCENE'
  | 'NO_PATIENT_FOUND'
  | 'ADVICE_ONLY'
  | 'CANCELLED_BY_CALLER'
  | 'DUPLICATE'
  | 'HOAX_CALL'
  | 'HANDLED_BY_OTHER_AGENCY'
export type Location = {
  address: string | null
  latitude: number | null
  longitude: number | null
  note: string | null
  source: string | null
}
export type Reported = {
  reason: string | null
  patientCount: number | null
  age: number | null
  sex: 'MALE' | 'FEMALE' | 'UNKNOWN' | null
  consciousness: 'YES' | 'NO' | 'UNKNOWN' | null
  breathing: 'NORMAL' | 'ABNORMAL' | 'NOT_BREATHING' | 'UNKNOWN' | null
  severeBleeding: 'YES' | 'NO' | 'UNKNOWN' | null
  symptomOnsetAt: string | null
}
export type CaseView = {
  caseId: string
  caseCode: string
  version: number
  status: CaseStatus
  outcome: CaseOutcome | null
  priority: string | null
  priorityFloor: string | null
  priorityOverrideReason: string | null
  complaintCode: string | null
  coordinatorId: string | null
  location: Location | null
  reported: Reported | null
  sceneHazards: string[]
  notifiedAgencies: string[]
  dispatcherNote: string | null
  dispatcherNoteUpdatedAt: string | null
  criteria: { code: string }[]
  createdAt: string
  closedAt: string | null
}
export type CaseListItem = {
  caseId: string
  caseCode: string
  status: CaseStatus
  priority: string | null
  complaintCode: string | null
  incidentAddress: string | null
  createdAt: string
  closedAt: string | null
}
export type CaseSummary = {
  caseId: string
  caseCode: string
  version: number
  status: CaseStatus
  priority: string | null
  complaintCode: string | null
  incidentAddress: string | null
  incidentLocation: Geo
  reportedPatientCount: number | null
  createdAt: string
}
export type CallView = {
  callId: string
  dispatcherId: string
  callerPhone: string | null
  callerName: string | null
  callerRelation: string | null
  startedAt: string
  endedAt: string | null
  outcome: string | null
  adviceGiven: string | null
  caseId: string | null
}
export type SuggestionView = {
  callId: string
  suggestionNo: number
  targetField:
    | 'INCIDENT_LOCATION'
    | 'REPORTED_PATIENT'
    | 'SCENE_HAZARD'
    | 'CHIEF_COMPLAINT'
    | 'TRIAGE_CRITERION'
    | 'PRIORITY'
  suggestedValue: Record<string, unknown>
  confidence: number
  evidenceText: string | null
  generatedAt: string
  decision: 'ACCEPTED' | 'EDITED' | 'REJECTED' | null
}

export type BeOrderStatus =
  | 'ISSUED'
  | 'ACKNOWLEDGED'
  | 'EN_ROUTE'
  | 'ON_SCENE'
  | 'TRANSPORTING'
  | 'COMPLETED'
  | 'RETURNED'
  | 'CANCELLED'
  | 'REPLACED'
export type OrderView = {
  orderId: string
  caseId: string
  status: BeOrderStatus
  responseMode: string
  unitId: string
  unitCode: string
  plateNumber: string
  stationId: string
  dispatcherId: string
  replacesOrderId: string | null
  issuedAt: string
  acknowledgedAt: string | null
  departedAt: string | null
  arrivedAt: string | null
  leftSceneAt: string | null
  completedAt: string | null
  returnedAt: string | null
}
export type UnitSnapshot = {
  unitId: string
  unitCode: string
  status: UnitView['availabilityStatus']
  stationId: string
  ambulanceId: string
  plateNumber: string
  vehicleType: UnitView['vehicleType']
  location: Geo
  shiftStartAt: string
  shiftEndAt: string
  driverId: string | null
  doctorId: string | null
  nurseIds: string[]
}
export type MissionView = { order: OrderView; emergencyCase: CaseSummary; unit: UnitSnapshot }
export type UnitOption = {
  unitId: string
  unitCode: string
  stationId: string
  plateNumber: string
  vehicleType: UnitView['vehicleType']
  meetsVehicleRequirement: boolean
  estimate: {
    distanceKm?: number
    distanceMeters?: number
    etaMinutes?: number
    etaSeconds?: number
  } | null
  recommended: boolean
}
export type UnitRecommendations = {
  caseId: string
  priority: string
  responseMode: string
  recommendedUnitCount: number
  warning: string | null
  units: UnitOption[]
}
export type CancellationView = {
  cancellationId: string
  orderId: string
  caseId: string
  unitId: string
  unitCode: string
  stationId: string
  reason: string
  reportedById: string
  reportedAt: string
  resolution: string | null
  resolvedAt: string | null
}

export type Disposition =
  | 'TRANSPORTED'
  | 'TREATED_ON_SCENE'
  | 'REFUSED_TRANSPORT'
  | 'DECEASED_ON_SCENE'
  | 'TRANSFERRED_TO_OTHER_UNIT'
  | 'NOT_FOUND'
export type EncounterView = {
  caseId: string
  patientLabel: string
  sceneTriageColor: 'RED' | 'YELLOW' | 'GREEN' | 'BLACK' | null
  estimatedAge: number | null
  physicalDescription: string | null
  disposition: Disposition | null
  patientId: string | null
  orderId: string | null
  medicalSpecialty: string | null
  provisionalDiagnosis: string | null
  reportStatus: 'DRAFT' | 'SIGNED'
  signedAt: string | null
  signedById: string | null
}
export type EncounterRequest = Pick<
  EncounterView,
  | 'sceneTriageColor'
  | 'estimatedAge'
  | 'physicalDescription'
  | 'disposition'
  | 'patientId'
  | 'medicalSpecialty'
  | 'provisionalDiagnosis'
>
export type CareRecordView = {
  recordId: string
  occurredAt: string
  recordedAt: string
  consciousnessLevel: 'ALERT' | 'VOICE' | 'PAIN' | 'UNRESPONSIVE' | null
  heartRate: number | null
  respiratoryRate: number | null
  spo2: number | null
  temperature: number | null
  systolicBp: number | null
  diastolicBp: number | null
  observation: string | null
  intervention: string | null
  doctorId: string | null
  nurseId: string | null
}

export type HospitalView = {
  hospitalId: string
  organization: Organization
  notificationChannel: 'WEB_APP' | 'WEBHOOK' | 'PHONE'
  webhookUrl: string | null
  specialties: string[]
  capacity: {
    versionNo: number
    workloadLevel: 'NORMAL' | 'BUSY' | 'OVERLOADED' | 'DIVERT'
    reportedAt: string
    sourceType: string
  } | null
}
export type ResourceLevel = {
  resourceTypeId: string
  totalCapacity: number | null
  availableCount: number | null
  operationalStatus: 'AVAILABLE' | 'LIMITED' | 'UNAVAILABLE' | null
}
export type CapacityReportView = {
  reportId: string
  hospitalId: string
  versionNo: number
  reportedAt: string
  workloadLevel: NonNullable<HospitalView['capacity']>['workloadLevel']
  sourceType: string
  reporterId: string | null
  note: string | null
  resources: ResourceLevel[]
}
export type ResourceType = {
  resourceTypeId: string
  name: string
  category: 'BED' | 'ROOM' | 'EQUIPMENT'
  unit: string | null
}
export type HospitalOption = {
  hospitalId: string
  name: string
  matchedSpecialties: string[]
  coversRequiredSpecialties: boolean
  workloadLevel: HospitalView['capacity'] extends infer C
    ? (C extends { workloadLevel: infer W } ? W : never) | null
    : never
  capacityReportedAt: string | null
  estimate: UnitOption['estimate']
}
export type BeRequestStatus =
  'CREATED' | 'DELIVERED' | 'ACKNOWLEDGED' | 'DECLINED' | 'ARRIVED' | 'CLOSED' | 'CANCELLED'
export type ReceivingRequestView = {
  requestId: string
  hospitalId: string
  caseId: string
  patientLabel: string
  status: BeRequestStatus
  senderId: string
  createdAt: string
  deliveredAt: string | null
  acknowledgedAt: string | null
  acknowledgedById: string | null
  eta: string | null
  arrivedAt: string | null
  closedAt: string | null
  responseNote: string | null
  cancelReason: string | null
  requiredResources: string[]
}
export type MessageView = { messageNo: number; authorId: string; content: string; sentAt: string }
export type HandoverView = {
  handoverId: string
  requestId: string
  caseId: string
  patientLabel: string
  status: 'PENDING' | 'COMPLETED' | 'DISPUTED'
  handoverTime: string
  patientCondition: PatientCondition
  summary: string | null
  doctorId: string
  doctorSignedAt: string
  receivedById: string | null
  receiverName: string | null
  receivedAt: string | null
}

export type AuditRecordView = {
  eventId: string
  occurredAt: string
  actorId: string | null
  actorName: string | null
  action: string
  outcome: 'SUCCESS' | 'FAILURE'
  targetType: string | null
  targetId: string | null
  detail: string | null
  clientIp: string | null
}
export type SystemHealth = {
  checkedAt: string
  components: { name: string; status: 'UP' | 'DOWN'; latencyMs: number }[]
}

// ---------- Enum translations ----------

export const ROLE: Record<BeRole, Role> = {
  DISPATCHER: 'DISPATCHER',
  STATION_MANAGER: 'STATION',
  IT_ADMIN: 'ADMIN',
  DOCTOR: 'DOCTOR',
  NURSE: 'NURSE',
  DRIVER: 'DRIVER',
  HOSPITAL_PERSONNEL: 'HOSPITAL',
}
export const BE_ROLE = Object.fromEntries(Object.entries(ROLE).map(([k, v]) => [v, k])) as Record<
  Role,
  BeRole
>

export const ACCOUNT_STATUS: Record<UserView['accountStatus'], AccountStatus> = {
  PENDING_ACTIVATION: 'ACTIVE',
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
  DISABLED: 'DISABLED',
}

export const VEHICLE: Record<UnitView['vehicleType'], AmbulanceType> = {
  ADVANCED: 'ALS',
  NEONATAL: 'ALS',
  BASIC: 'BLS',
}

export const LOAD: Record<NonNullable<HospitalView['capacity']>['workloadLevel'], HospitalLoad> = {
  NORMAL: 'NORMAL',
  BUSY: 'BUSY',
  OVERLOADED: 'OVERLOADED',
  DIVERT: 'SUSPENDED',
}
export const BE_LOAD: Record<HospitalLoad, NonNullable<HospitalView['capacity']>['workloadLevel']> =
  { NORMAL: 'NORMAL', BUSY: 'BUSY', OVERLOADED: 'OVERLOADED', SUSPENDED: 'DIVERT' }

/** Order status as the frontend shows it. AT_HOSPITAL is a transporting order whose hospital has recorded the arrival. */
export function orderStatus(s: BeOrderStatus, arrivedAtHospital: boolean): OrderStatus {
  switch (s) {
    case 'ISSUED':
      return 'SENT'
    case 'ACKNOWLEDGED':
    case 'EN_ROUTE':
      return 'EN_ROUTE'
    case 'TRANSPORTING':
      return arrivedAtHospital ? 'AT_HOSPITAL' : 'TRANSPORTING'
    case 'COMPLETED':
    case 'RETURNED':
      return 'COMPLETED'
    case 'REPLACED':
      return 'SUPERSEDED'
    default:
      return s
  }
}

export const NOTICE_STATUS: Record<BeRequestStatus, NoticeStatus> = {
  CREATED: 'SENT',
  DELIVERED: 'SENT',
  ACKNOWLEDGED: 'OPENED',
  ARRIVED: 'OPENED',
  CLOSED: 'HANDED_OVER',
  DECLINED: 'WITHDRAWN',
  CANCELLED: 'WITHDRAWN',
}

export const OUTCOME_OF: Partial<Record<Disposition, MissionOutcome>> = {
  TRANSPORTED: 'HANDED_OVER',
  TREATED_ON_SCENE: 'TREATED_ON_SCENE',
  REFUSED_TRANSPORT: 'REFUSED',
  DECEASED_ON_SCENE: 'DECEASED',
  NOT_FOUND: 'NO_PATIENT',
}
export const DISPOSITION_OF: Record<MissionOutcome, Disposition> = {
  HANDED_OVER: 'TRANSPORTED',
  TREATED_ON_SCENE: 'TREATED_ON_SCENE',
  REFUSED: 'REFUSED_TRANSPORT',
  DECEASED: 'DECEASED_ON_SCENE',
  NO_PATIENT: 'NOT_FOUND',
}

/** Case outcome when the dispatcher closes a case, from what the crews recorded (most serious first). */
export function caseOutcome(dispositions: (Disposition | null)[]): CaseOutcome {
  const order: [Disposition, CaseOutcome][] = [
    ['TRANSPORTED', 'TRANSPORTED'],
    ['DECEASED_ON_SCENE', 'DECEASED_ON_SCENE'],
    ['TREATED_ON_SCENE', 'TREATED_ON_SCENE'],
    ['REFUSED_TRANSPORT', 'REFUSED_TRANSPORT'],
  ]
  return order.find(([d]) => dispositions.includes(d))?.[1] ?? 'NO_PATIENT_FOUND'
}

/** Cancel reasons of the D-03b dialog → case outcome. */
export function cancelOutcome(reason: string): CaseOutcome {
  if (reason.startsWith('Cuộc gọi trùng')) return 'DUPLICATE'
  if (reason.startsWith('Cuộc gọi giả')) return 'HOAX_CALL'
  if (reason.startsWith('Bệnh nhân đã được đưa đi')) return 'HANDLED_BY_OTHER_AGENCY'
  return 'CANCELLED_BY_CALLER'
}

export const RELATION_LABEL: Record<string, string> = {
  SELF: 'Chính bệnh nhân',
  FAMILY: 'Người nhà',
  BYSTANDER: 'Người qua đường',
  HEALTH_FACILITY: 'Cơ sở y tế',
  AUTHORITY: 'Cơ quan chức năng',
  OTHER: 'Khác',
  UNKNOWN: '',
}

/** Free-text relation typed by the dispatcher → caller_relation. */
export function relationOf(text: string): string {
  const t = text.trim().toLowerCase()
  if (!t) return 'UNKNOWN'
  if (/chính|bản thân|bệnh nhân/.test(t)) return 'SELF'
  if (/con|bố|mẹ|cha|vợ|chồng|anh|chị|em|ông|bà|cháu|người nhà|cô|chú|dì|cậu|bác/.test(t))
    return 'FAMILY'
  if (/qua đường|hàng xóm|người lạ|nhân chứng/.test(t)) return 'BYSTANDER'
  if (/bệnh viện|phòng khám|trạm y tế|cơ sở y tế/.test(t)) return 'HEALTH_FACILITY'
  if (/công an|cảnh sát|chính quyền|phường|xã/.test(t)) return 'AUTHORITY'
  return 'OTHER'
}

export const SPECIALTY_LABEL: Record<string, string> = {
  EMERGENCY: 'Cấp cứu',
  TRAUMA: 'Chấn thương',
  NEUROSURGERY: 'Ngoại thần kinh',
  STROKE: 'Đột quỵ',
  CARDIOLOGY: 'Tim mạch',
  CARDIAC_INTERVENTION: 'Tim mạch can thiệp',
  GENERAL_SURGERY: 'Ngoại tổng quát',
  ORTHOPEDICS: 'Chấn thương chỉnh hình',
  BURN: 'Bỏng',
  OBSTETRICS: 'Sản khoa',
  PEDIATRICS: 'Nhi',
  NEONATOLOGY: 'Sơ sinh',
  TOXICOLOGY: 'Chống độc',
  PSYCHIATRY: 'Tâm thần',
  INFECTIOUS_DISEASE: 'Truyền nhiễm',
  INTERNAL_MEDICINE: 'Nội khoa',
}

export const geo = (g: Geo | undefined, fallback = { lat: 10.7769, lng: 106.7009 }) =>
  g && g.latitude != null ? { lat: Number(g.latitude), lng: Number(g.longitude) } : fallback

/** Separator that keeps the "other notes" of a hand-over inside its summary until a column exists. */
export const NOTE_MARK = '\n\nGhi chú khác: '
