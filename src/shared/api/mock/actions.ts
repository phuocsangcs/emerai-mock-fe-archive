// Business actions shared by the API handlers and the background simulator.

import type { DispatchOrder, Handover, MissionOutcome } from '../types'
import { audit, fail, nextId, sendHome } from './db'
import { makeRoute } from './geo'
import type { Db } from './seed'
import { hospitalOptions } from './views'

/** Units driven by real users in the demo. All other units are simulated crews. */
export const INTERACTIVE_UNITS = ['U-A']
/** Hospitals whose staff use the H-01 screen in the demo; others open notices automatically. */
export const INTERACTIVE_HOSPITALS = ['h-saomai']

const unitOf = (db: Db, o: DispatchOrder) => db.units.find((u) => u.id === o.unitId)!
const incidentOf = (db: Db, o: DispatchOrder) => db.incidents.find((i) => i.id === o.incidentId)!

/** Doctor, nurse and driver of the crew assigned to the order's unit. */
export function crewMemberIds(db: Db, o: DispatchOrder) {
  const crew = db.crews.find((c) => c.id === unitOf(db, o).crewId)
  return [crew?.doctorId, crew?.nurseId, crew?.driverId].filter(Boolean) as string[]
}

/**
 * Records one crew member's confirmation. The order is taken, and the unit sets off, only once
 * every member of the crew has confirmed; until then it stays SENT. Returns true at that moment.
 */
export function acceptOrder(db: Db, o: DispatchOrder, userId: string) {
  if (o.status !== 'SENT') return false
  if (!o.acceptedBy.includes(userId)) o.acceptedBy = [...o.acceptedBy, userId]
  if (!crewMemberIds(db, o).every((id) => o.acceptedBy.includes(id))) return false
  const u = unitOf(db, o)
  o.status = 'EN_ROUTE'
  o.acceptedAt = new Date().toISOString()
  o.route = makeRoute(u.position, incidentOf(db, o).location, 'SCENE')
  u.status = 'DISPATCHED'
  u.returnRoute = null
  return true
}

export function arriveScene(db: Db, o: DispatchOrder) {
  if (o.status !== 'EN_ROUTE') fail(409, 'Lệnh không ở trạng thái đang đến hiện trường.')
  const u = unitOf(db, o)
  o.status = 'ON_SCENE'
  o.arrivedAt = new Date().toISOString()
  u.status = 'ON_SCENE'
  u.position = incidentOf(db, o).location
  u.positionLabel = 'Tại hiện trường'
}

/** Assigns a patient of the incident to the unit (at most one per unit) and marks it verified. */
export function assignPatient(db: Db, o: DispatchOrder, patientId?: string) {
  const mine = db.patients.find((p) => p.incidentId === o.incidentId && p.unitId === o.unitId)
  if (mine) return mine
  const p = patientId ? db.patients.find((x) => x.id === patientId) : db.patients.find((x) => x.incidentId === o.incidentId && !x.unitId)
  if (!p) {
    const n = db.patients.filter((x) => x.incidentId === o.incidentId).length + 1
    const created = { id: nextId(db, 'patient', 'p-new-'), incidentId: o.incidentId, label: `Bệnh nhân ${n}`, name: null, age: null, sex: null, summary: 'Bệnh nhân phát hiện tại hiện trường', history: '', priority: incidentOf(db, o).priority, verified: true, unitId: o.unitId, hospitalId: null, vitals: null, vitalsLog: [], care: [], outcome: null }
    db.patients.push(created)
    return created
  }
  if (p.unitId && p.unitId !== o.unitId) fail(409, `${p.label} đã được gán cho xe khác.`)
  p.unitId = o.unitId
  p.verified = true
  return p
}

export function chooseHospital(db: Db, o: DispatchOrder, hospitalId: string, by: string) {
  if (!['ON_SCENE', 'TRANSPORTING'].includes(o.status)) fail(409, 'Chỉ chọn bệnh viện khi đã ở hiện trường hoặc đang chuyển viện.')
  const u = unitOf(db, o)
  const inc = incidentOf(db, o)
  const p = assignPatient(db, o)
  const h = db.hospitals.find((x) => x.id === hospitalId) ?? fail(404, 'Không tìm thấy bệnh viện.')
  const now = new Date()
  // Changing destination: withdraw the old notice.
  for (const n of db.notices.filter((x) => x.patientId === p.id && (x.status === 'SENT' || x.status === 'OPENED'))) {
    if (n.hospitalId === hospitalId) fail(409, 'Đã gửi thông báo tới bệnh viện này.')
    n.status = 'WITHDRAWN'
    n.withdrawnAt = now.toISOString()
    n.withdrawReason = `BS đổi sang ${h.name}`
  }
  p.hospitalId = h.id
  o.route = makeRoute(u.position, h.location, 'HOSPITAL', now)
  if (o.status === 'ON_SCENE') o.departedAt = now.toISOString()
  o.status = 'TRANSPORTING'
  u.status = 'TRANSPORTING'
  const prepare = db.facilities.filter((f) => f.hospitalId === h.id && f.forRecommendation && hospitalOptions(db, inc, u.position)[0]?.matched.some((m) => f.specialties.includes(m))).map((f) => f.name)
  db.notices.push({
    id: nextId(db, 'notice', 'RN-'),
    incidentId: inc.id,
    patientId: p.id,
    hospitalId: h.id,
    orderId: o.id,
    sentAt: now.toISOString(),
    sentBy: by,
    openedAt: null,
    status: 'SENT',
    withdrawnAt: null,
    withdrawReason: null,
    handedOverAt: null,
    etaAt: new Date(now.getTime() + o.route.etaMinutes * 60_000).toISOString(),
    summary: `${p.summary}${p.care.length ? '. ' + p.care.map((c) => c.text).join('; ') : ''}`,
    history: p.history,
    prepare: prepare.length ? prepare.slice(0, 3) : ['Giường hồi sức cấp cứu (HSCC)'],
    messages: [],
  })
  audit(db, { category: 'HOSPITAL', action: 'Gửi thông báo tiếp nhận', target: `#${inc.id} · ${p.label} → ${h.name}`, result: 'SUCCESS', actor: by })
}

export function arriveHospital(db: Db, o: DispatchOrder) {
  if (o.status !== 'TRANSPORTING') fail(409, 'Xe chưa ở trạng thái chuyển viện.')
  const u = unitOf(db, o)
  o.status = 'AT_HOSPITAL'
  o.atHospitalAt = new Date().toISOString()
  if (o.route) u.position = o.route.to
}

export type HandoverInput = { condition?: Handover['condition']; summary?: string; receiver?: string; note?: string }

/**
 * Ends an order. A hand-over at hospital also creates the HANDOVER signed by the crew doctor,
 * waiting for the hospital to sign for the patient.
 */
export function completeOrder(db: Db, o: DispatchOrder, outcome: MissionOutcome, by: string, handover: HandoverInput = {}) {
  if (!['ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL', 'EN_ROUTE'].includes(o.status)) fail(409, 'Lệnh đã kết thúc.')
  const now = new Date().toISOString()
  o.status = 'COMPLETED'
  o.completedAt = now
  o.outcome = outcome
  o.outcomeBy = by
  const p = db.patients.find((x) => x.incidentId === o.incidentId && x.unitId === o.unitId)
  if (p) p.outcome = outcome
  for (const n of db.notices.filter((x) => x.orderId === o.id && (x.status === 'SENT' || x.status === 'OPENED'))) {
    if (outcome === 'HANDED_OVER') {
      n.status = 'HANDED_OVER'
      n.handedOverAt = now
      n.openedAt ??= now
      const crew = db.crews.find((c) => c.id === db.units.find((u) => u.id === o.unitId)?.crewId)
      const doctor = db.accounts.find((a) => a.id === crew?.doctorId)?.displayName ?? by
      db.handovers.push({
        id: nextId(db, 'handover', 'HO-'),
        noticeId: n.id,
        incidentId: o.incidentId,
        patientId: n.patientId,
        status: 'PENDING',
        handoverAt: now,
        condition: handover.condition ?? 'STABLE',
        summary: handover.summary?.trim() || n.summary,
        note: handover.note?.trim() || null,
        doctorName: doctor,
        doctorSignedAt: now,
        receiverName: handover.receiver?.trim() || null,
        receivedBy: null,
        receivedAt: null,
        disputeNote: null,
      })
      audit(db, { category: 'PATIENT', action: 'Ký bàn giao bệnh nhân', target: `#${o.incidentId} · ${doctor} · chờ bệnh viện ký nhận`, result: 'SUCCESS', actor: by })
    } else {
      n.status = 'WITHDRAWN'
      n.withdrawnAt = now
      n.withdrawReason = 'Kíp xe kết thúc nhiệm vụ không chuyển viện'
    }
  }
  sendHome(db, o.unitId)
  audit(db, { category: 'DISPATCH', action: 'Xác nhận kết quả nhiệm vụ', target: `${o.id} · #${o.incidentId}`, result: 'SUCCESS', actor: by })
}
