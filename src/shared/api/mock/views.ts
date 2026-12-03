import type { Account, DispatchOrder, Hospital, Incident, LatLng, Patient, ShiftSlot, Unit } from '../types'
import type {
  CrewMemberView,
  FacilityStatus,
  HospitalOption,
  HospitalView,
  IncidentDetail,
  IncidentSummary,
  OrderView,
  PatientView,
  UnitOption,
  UnitView,
} from '../views'
import { isActiveOrder } from './db'
import { distanceKm, etaMinutes, remainingMinutes, routeProgress } from './geo'
import { currentSlot, shiftDate, type Db } from './seed'

export const STALE_MIN = 15

const short = (a: Account) => `${a.displayName.split(' ')[0]} ${a.name.split(' ').pop()}`

export function memberView(db: Db, id: string | null): CrewMemberView | null {
  const a = id ? db.accounts.find((x) => x.id === id) : undefined
  if (!a) return null
  const date = shiftDate(new Date())
  const slot = currentSlot(new Date())
  const c = db.clockIns.find((x) => x.userId === a.id && x.date === date && x.slot === slot && !x.outAt)
  return { id: a.id, name: a.name, displayName: a.displayName, short: short(a), role: a.role, clockedInAt: c?.inAt ?? null }
}

export const crewMembers = (db: Db, crewId: string | null) => {
  const c = db.crews.find((x) => x.id === crewId)
  return c ? ([c.doctorId, c.nurseId, c.driverId].map((id) => memberView(db, id)).filter(Boolean) as CrewMemberView[]) : []
}

export function isOnShift(db: Db, unitId: string, at = new Date()) {
  // Demo only: the unit played by real users (U-A) is always on duty so it can take orders at any hour.
  if (unitId === 'U-A') return true
  const date = shiftDate(at)
  const slot = currentSlot(at)
  return db.stationShifts.some((s) => s.date === date && s.slot === slot && s.unitIds.includes(unitId))
}

export function unitView(db: Db, u: Unit, now = Date.now()): UnitView {
  const amb = db.ambulances.find((a) => a.id === u.ambulanceId)!
  const crew = db.crews.find((c) => c.id === u.crewId)
  const o = u.currentOrderId ? db.orders.find((x) => x.id === u.currentOrderId) : undefined
  const inc = o ? db.incidents.find((i) => i.id === o.incidentId) : undefined
  const route = o?.route && (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING') ? o.route : u.returnRoute
  const members = crewMembers(db, u.crewId)
  return {
    ...u,
    plate: amb.plate,
    type: amb.type,
    stationName: db.stations.find((s) => s.id === u.stationId)?.name ?? '',
    crewName: crew?.name ?? '',
    members,
    order: o && inc ? { id: o.id, incidentId: o.incidentId, status: o.status, priority: inc.priority } : null,
    route: route ?? null,
    progress: route ? routeProgress(route, now) : null,
    remainingMin: route ? remainingMinutes(route, now) : null,
    onShift: isOnShift(db, u.id),
    crewReady: members.length === 3 && members.every((m) => m.clockedInAt),
  }
}

// ---------- Incidents ----------

const PRIORITY_WORD = { P1: 'nguy kịch', P2: 'khẩn cấp', P3: 'cần xe, không khẩn', P4: 'tư vấn' } as const

export function phaseOf(db: Db, i: Incident): IncidentSummary['phase'] {
  if (i.status === 'CLOSED') return 'CLOSED'
  if (i.status === 'CANCELLED') return 'CANCELLED'
  const active = db.orders.filter((o) => o.incidentId === i.id && isActiveOrder(o))
  // Every vehicle has finished its order: only the dispatcher's closing is left.
  if (!active.length && db.orders.some((o) => o.incidentId === i.id && o.status === 'COMPLETED')) return 'AWAITING_CLOSE'
  if (!active.length) return 'AWAITING_DISPATCH'
  if (active.some((o) => o.status === 'TRANSPORTING' || o.status === 'AT_HOSPITAL')) return 'TRANSPORTING'
  if (active.some((o) => o.status === 'ON_SCENE')) return 'ON_SCENE'
  return 'DISPATCHED'
}

export function incidentSummary(db: Db, i: Incident): IncidentSummary {
  const orders = db.orders.filter((o) => o.incidentId === i.id)
  const active = orders.filter(isActiveOrder)
  const patients = db.patients.filter((p) => p.incidentId === i.id)
  const phase = phaseOf(db, i)
  const code = (o: DispatchOrder) => db.units.find((u) => u.id === o.unitId)?.code ?? '?'
  const plate = (o: DispatchOrder) => db.ambulances.find((a) => a.id === db.units.find((u) => u.id === o.unitId)?.ambulanceId)?.plate ?? ''
  const transporting = patients.find((p) => p.hospitalId && active.some((o) => o.unitId === p.unitId && o.status === 'TRANSPORTING'))
  const statusLine =
    phase === 'AWAITING_DISPATCH'
      ? db.units.some((u) => u.status === 'AVAILABLE')
        ? 'Chưa điều xe'
        : 'Chưa điều xe · chờ xe trống'
      : phase === 'TRANSPORTING' && transporting
        ? `Đang chuyển viện → ${db.hospitals.find((h) => h.id === transporting.hospitalId)?.name ?? ''}`
        : orders.length > 1
          ? `${orders.length} lệnh · ${active.map(code).join(', ')}${orders.some((o) => o.status === 'SUPERSEDED') ? ` · ${orders.filter((o) => o.status === 'SUPERSEDED').length} đã thay thế` : ''}`
          : phase === 'ON_SCENE'
            ? 'Tại hiện trường'
            : phase === 'DISPATCHED'
              ? 'Đang điều động'
              : phase === 'CLOSED'
                ? 'Đã đóng'
                : 'Đã huỷ'
  return {
    ...i,
    phase,
    orderCount: orders.length,
    activeUnits: active.map(code),
    supersededCount: orders.filter((o) => o.status === 'SUPERSEDED').length,
    patientCount: Math.max(patients.length, i.estimatedPatients),
    verifiedCount: patients.filter((p) => p.verified).length,
    statusLine,
    plates: orders.filter((o) => o.status !== 'SUPERSEDED').map(plate),
  }
}

export function orderView(db: Db, o: DispatchOrder, now = Date.now()): OrderView {
  const u = db.units.find((x) => x.id === o.unitId)!
  const amb = db.ambulances.find((a) => a.id === u.ambulanceId)!
  const p = db.patients.find((x) => x.incidentId === o.incidentId && x.unitId === u.id)
  const live = o.route && (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING')
  return {
    ...o,
    unitCode: u.code,
    plate: amb.plate,
    type: amb.type,
    stationName: db.stations.find((s) => s.id === u.stationId)?.name ?? '',
    patientLabel: p?.label ?? null,
    patientPriority: p?.priority ?? null,
    progress: live ? routeProgress(o.route!, now) : null,
    remainingMin: live ? remainingMinutes(o.route!, now) : null,
    hospitalName: p?.hospitalId ? (db.hospitals.find((h) => h.id === p.hospitalId)?.name ?? null) : null,
  }
}

export function patientView(db: Db, p: Patient): PatientView {
  const u = p.unitId ? db.units.find((x) => x.id === p.unitId) : undefined
  const o = u ? db.orders.find((x) => x.incidentId === p.incidentId && x.unitId === u.id && x.status !== 'SUPERSEDED') : undefined
  const n = db.notices.filter((x) => x.patientId === p.id && x.status !== 'WITHDRAWN').at(-1)
  return {
    ...p,
    // Stores saved before the log existed have only the latest set.
    vitalsLog: p.vitalsLog ?? (p.vitals ? [p.vitals] : []),
    unitCode: u?.code ?? null,
    plate: u ? (db.ambulances.find((a) => a.id === u.ambulanceId)?.plate ?? null) : null,
    hospitalName: p.hospitalId ? (db.hospitals.find((h) => h.id === p.hospitalId)?.name ?? null) : null,
    orderStatus: o?.status ?? null,
    notice: n ? { id: n.id, status: n.status, sentAt: n.sentAt, openedAt: n.openedAt, etaAt: n.etaAt } : null,
  }
}

export function incidentDetail(db: Db, i: Incident): IncidentDetail {
  const orders = db.orders.filter((o) => o.incidentId === i.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const patients = db.patients.filter((p) => p.incidentId === i.id)
  const active = orders.filter(isActiveOrder)
  const timeline: IncidentDetail['timeline'] = []
  i.calls.forEach((c, n) => timeline.push({ label: n === 0 ? `Cuộc gọi 1 · tạo sự cố` : `Cuộc gọi ${n + 1} gắn vào sự cố`, at: c.at, state: 'done' }))
  if (i.aiTriage || i.complaintCode) timeline.push({ label: `Xác nhận mức ${PRIORITY_WORD[i.priority]}${orders.length ? ` · điều ${orders.map((o) => db.units.find((u) => u.id === o.unitId)?.code).join(', ')}` : ''}`, at: orders.at(-1)?.createdAt ?? i.createdAt, state: 'done' })
  for (const o of orders.filter((x) => x.supersedesId)) timeline.push({ label: `Trạm cử ${db.units.find((u) => u.id === o.unitId)?.code} thay ${db.units.find((u) => u.id === db.orders.find((x) => x.id === o.supersedesId)?.unitId)?.code}`, at: o.createdAt, state: 'done' })
  const closed = i.status !== 'OPEN'
  const allOnScene = active.length > 0 && active.every((o) => ['ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL', 'COMPLETED'].includes(o.status))
  // One step per vehicle sent (replaced ones excluded): when it reached the scene, or when it should.
  const hhmm = (t: number | string) => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  const sent = orders.filter((o) => o.status !== 'SUPERSEDED').sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  for (const o of sent) {
    const code = db.units.find((u) => u.id === o.unitId)?.code
    const arrived = !!o.arrivedAt
    timeline.push({
      label: `${code} tới hiện trường`,
      at: o.arrivedAt,
      detail: arrived
        ? undefined
        : o.status === 'CANCELLED'
          ? 'Lệnh đã huỷ'
          : o.status === 'SENT'
            ? 'Chờ kíp nhận lệnh'
            : o.route
              ? `Dự kiến ${hhmm(Date.parse(o.route.startedAt) + o.route.etaMinutes * 60_000)}`
              : 'Đang đến',
      state: arrived || closed ? 'done' : o.status === 'CANCELLED' ? 'pending' : 'current',
    })
  }
  if (!sent.length) timeline.push({ label: 'Xe tới hiện trường', at: null, detail: closed ? '—' : 'Chưa điều xe', state: 'pending' })
  const withOutcome = patients.filter((p) => p.outcome).length
  timeline.push({ label: 'Bệnh nhân có kết quả', at: null, detail: `${withOutcome}/${patients.length} bệnh nhân`, state: closed || (patients.length > 0 && withOutcome === patients.length) ? 'done' : allOnScene ? 'current' : 'pending' })
  timeline.push({ label: i.status === 'CANCELLED' ? 'Huỷ sự cố' : 'Đóng sự cố', at: i.closedAt, detail: i.closedAt ? undefined : '—', state: closed ? 'done' : 'pending' })
  timeline.forEach((t, n) => t.state === 'current' && timeline.slice(n + 1).forEach((x) => x.state === 'current' && (x.state = 'pending')))
  return { incident: incidentSummary(db, i), orders: orders.map((o) => orderView(db, o)), patients: patients.map((p) => patientView(db, p)), timeline }
}

// ---------- Unit recommendation ----------

/** Units that can take a new order now: available, rostered for this shift, whole crew clocked in. */
export function unitOptions(db: Db, target: LatLng, exclude: string[] = []): UnitOption[] {
  const list = db.units
    .filter((u) => u.status === 'AVAILABLE' && !exclude.includes(u.id))
    .map((u) => ({ u, v: unitView(db, u) }))
    .filter(({ v }) => v.onShift && v.crewReady)
    .map(({ u, v }) => {
      const d = distanceKm(u.position, target)
      return { unitId: u.id, code: u.code, plate: v.plate, type: v.type, stationName: v.stationName, distanceKm: Math.round(d * 10) / 10, etaMinutes: etaMinutes(d), recommended: false }
    })
    .sort((a, b) => a.etaMinutes - b.etaMinutes || (a.type === 'ALS' ? -1 : 1))
  if (list[0]) list[0].recommended = true
  return list
}

// ---------- Hospitals ----------

export function hospitalView(db: Db, h: Hospital, now = Date.now()): HospitalView {
  const latest = db.reports.filter((r) => r.hospitalId === h.id).sort((a, b) => b.at.localeCompare(a.at))[0]
  const facilities: FacilityStatus[] = db.facilities
    .filter((f) => f.hospitalId === h.id && f.state !== 'RETIRED')
    .map((f) => {
      const available = latest?.available[f.id] ?? null
      const single = f.total === 1 && f.group === 'EQUIPMENT'
      return {
        id: f.id,
        name: f.name,
        short: f.short,
        group: f.group,
        total: f.total,
        available,
        state: f.state,
        forRecommendation: f.forRecommendation,
        level: f.state === 'PAUSED' || available === 0 ? 'NONE' : single ? 'READY' : available !== null && available <= Math.max(1, f.total * 0.2) ? 'LOW' : 'OK',
      }
    })
  const icu = facilities.find((f) => f.id.endsWith(':hscc'))
  return {
    ...h,
    load: latest?.load ?? null,
    reportedAt: latest?.at ?? null,
    reportedBy: latest?.by ?? null,
    stale: !latest || (now - Date.parse(latest.at)) / 60_000 > STALE_MIN,
    icuBeds: icu ? { available: icu.available ?? 0, total: icu.total } : null,
    facilities,
  }
}

const NEEDS: Record<string, string[]> = {
  'Ngừng tuần hoàn': ['Tim mạch can thiệp', 'Hồi sức tích cực'],
  'Đa chấn thương': ['Chấn thương', 'Ngoại thần kinh'],
  'Đột quỵ': ['Đột quỵ'],
  'Hô hấp': ['Hồi sức tích cực'],
}

export function needsOf(i: Incident) {
  const cat = i.aiTriage?.category ?? ''
  if (NEEDS[cat]) return NEEDS[cat]
  const byComplaint: Record<string, string[]> = { ARR: NEEDS['Ngừng tuần hoàn'], TRA: NEEDS['Đa chấn thương'], STR: NEEDS['Đột quỵ'], BRE: NEEDS['Hô hấp'], CHE: ['Tim mạch'], FAL: ['Chấn thương'], INJ: ['Chấn thương'] }
  if (i.complaintCode && byComplaint[i.complaintCode]) return byComplaint[i.complaintCode]
  if (/COPD|thở/i.test(i.title)) return NEEDS['Hô hấp']
  if (/tai nạn|chấn thương|té/i.test(i.title)) return ['Chấn thương']
  if (/tim|ngực/i.test(i.title)) return ['Tim mạch']
  return ['Cấp cứu']
}

/** Hospital suggestions for a crew: capability match, free ICU beds, load and travel time. */
export function hospitalOptions(db: Db, i: Incident, from: LatLng): HospitalOption[] {
  const needs = needsOf(i)
  const loadPenalty = { NORMAL: 0, BUSY: 8, OVERLOADED: 25, SUSPENDED: 60 }
  return db.hospitals
    .filter((h) => h.activation === 'ACTIVE')
    .map((h) => {
      const v = hospitalView(db, h)
      const matched = needs.filter((n) => h.capabilities.some((c) => c.toLowerCase().includes(n.toLowerCase())))
      const missing = needs.filter((n) => !matched.includes(n))
      // A children's hospital does not take adults.
      if (h.specialties.includes('Nhi') && !/trẻ|bé|nhi/i.test(i.title)) missing.push('Chỉ nhận trẻ em')
      const d = distanceKm(from, h.location)
      const eta = etaMinutes(d)
      const beds = v.icuBeds?.available ?? 0
      const score = Math.max(
        20,
        Math.min(99, Math.round(100 - missing.length * 22 - (v.load ? loadPenalty[v.load] : 15) - eta * 0.9 + Math.min(beds, 4) * 1.5 - (v.stale ? 6 : 0))),
      )
      return { ...v, score, distanceKm: Math.round(d * 10) / 10, etaMinutes: eta, matched, missing }
    })
    .sort((a, b) => b.score - a.score)
}

export const slotOf = (d = new Date()): ShiftSlot => currentSlot(d)
