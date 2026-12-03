import type { Handover, Account, MissionOutcome, Vitals } from '../../types'
import type { CrewHome, MissionView } from '../../views'
import { acceptOrder, arriveHospital, arriveScene, assignPatient, chooseHospital, completeOrder, crewMemberIds } from '../actions'
import { audit, fail, isActiveOrder, me, nextId } from '../db'
import { distanceKm, etaMinutes, positionOnRoute, routeProgress } from '../geo'
import { addDays, currentSlot, mondayOf, shiftDate, slotEnd, slotStart } from '../../../lib/time'
import type { Db } from '../seed'
import type { RouteDef } from '../server'
import { hospitalOptions, hospitalView, incidentDetail, orderView, patientView, unitView } from '../views'


export function myUnit(db: Db, user: Account) {
  const crew = db.crews.find((c) => [c.doctorId, c.nurseId, c.driverId].includes(user.id))
  const unit = crew ? db.units.find((u) => u.crewId === crew.id) : undefined
  return { crew, unit }
}

function myOrder(db: Db, user: Account) {
  const { unit } = myUnit(db, user)
  if (!unit) return undefined
  return db.orders.filter((o) => o.unitId === unit.id && isActiveOrder(o)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
}

const order = (db: Db, id: string, user: Account) => {
  const o = db.orders.find((x) => x.id === id) ?? fail(404, 'Không tìm thấy lệnh.')
  const { unit } = myUnit(db, user)
  if (o.unitId !== unit?.id) fail(403, 'Lệnh này không thuộc xe của bạn.')
  return o
}

const requireRole = (user: Account, roles: Account['role'][], msg: string) => {
  if (!roles.includes(user.role)) fail(403, msg)
}

function mission(db: Db, user: Account): MissionView | null {
  const o = myOrder(db, user)
  if (!o) return null
  const u = db.units.find((x) => x.id === o.unitId)!
  const inc = db.incidents.find((i) => i.id === o.incidentId)!
  const p = db.patients.find((x) => x.incidentId === o.incidentId && x.unitId === u.id)
  const h = p?.hospitalId ? db.hospitals.find((x) => x.id === p.hospitalId) : undefined
  const notice = p ? db.notices.filter((n) => n.patientId === p.id && n.status !== 'WITHDRAWN').at(-1) : undefined
  const stage = ({ SENT: 0, EN_ROUTE: 1, ON_SCENE: 2, TRANSPORTING: 3, AT_HOSPITAL: 4 } as const)[o.status as 'SENT'] ?? 4
  return {
    order: orderView(db, o),
    incident: inc,
    unit: unitView(db, u),
    patient: p ? patientView(db, p) : null,
    incidentPatients: db.patients.filter((x) => x.incidentId === inc.id).map((x) => patientView(db, x)),
    incidentOrders: db.orders.filter((x) => x.incidentId === inc.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((x) => orderView(db, x)),
    timeline: incidentDetail(db, inc).timeline,
    hospital: h ? hospitalView(db, h) : null,
    notice: notice ?? null,
    replacement: db.replacements.find((r) => r.orderId === o.id) ?? null,
    stage,
    geofence: !!o.route && (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING') && routeProgress(o.route) >= 0.92,
    toScene: { distanceKm: Math.round(distanceKm(u.position, inc.location) * 10) / 10, etaMinutes: etaMinutes(distanceKm(u.position, inc.location)) },
  }
}

function scheduleWeek(db: Db, user: Account, start: string) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const today = shiftDate(new Date())
  const slotNow = currentSlot(new Date())
  const { unit } = myUnit(db, user)
  const entries = days.flatMap((date) => {
    const center = db.centerShifts.filter((s) => s.date === date && s.members.some((m) => m.userId === user.id))
    const station = unit ? db.stationShifts.filter((s) => s.date === date && s.unitIds.includes(unit.id)) : []
    return [
      ...center.map((s) => ({ date, slot: s.slot, label: s.desk, duty: s.members.find((m) => m.userId === user.id)!.duty })),
      ...station.map((s) => ({ date, slot: s.slot, label: `Xe ${db.ambulances.find((a) => a.id === unit!.ambulanceId)?.plate} · ${db.crews.find((c) => c.id === unit!.crewId)?.name}`, duty: 'MAIN' as const })),
    ].map((e) => {
      const ci = db.clockIns.find((c) => c.userId === user.id && c.date === e.date && c.slot === e.slot)
      const isNow = e.date === today && e.slot === slotNow
      const end = slotEnd(e.date, e.slot)
      const state = isNow ? 'TODAY' : end.getTime() < Date.now() ? (ci ? 'DONE' : 'MISSED') : 'UPCOMING'
      return { ...e, state, clockIn: ci?.inAt ?? null, clockOut: ci?.outAt ?? null, startsAt: slotStart(e.date, e.slot).toISOString(), endsAt: end.toISOString() }
    })
  })
  const current = entries.find((e) => e.state === 'TODAY') ?? null
  const shift = current ? db.centerShifts.find((s) => s.date === current.date && s.slot === current.slot) : undefined
  return {
    start,
    days,
    entries,
    current,
    coworkers: shift ? shift.members.map((m) => ({ name: db.accounts.find((a) => a.id === m.userId)?.name ?? '', duty: m.duty })) : [],
  }
}

export const crewRoutes: RouteDef[] = [
  [
    'GET',
    '/schedule/week',
    ({ db, query }) => {
      const user = me(db)
      const ref = query.get('start') ?? shiftDate(new Date())
      return scheduleWeek(db, user, mondayOf(ref))
    },
  ],
  [
    'POST',
    '/schedule/clock-in',
    ({ db }) => {
      const user = me(db)
      const date = shiftDate(new Date())
      const slot = currentSlot(new Date())
      const rostered = scheduleWeek(db, user, date).entries.some((e) => e.state === 'TODAY')
      const existing = db.clockIns.find((c) => c.userId === user.id && c.date === date && c.slot === slot)
      if (existing && !existing.outAt) fail(409, 'Bạn đã vào ca.')
      if (existing) existing.outAt = null
      else db.clockIns.push({ userId: user.id, date, slot, inAt: new Date().toISOString(), outAt: null, mode: rostered ? 'ROSTERED' : 'AD_HOC' })
      user.personnelStatus = 'ON_SHIFT'
      audit(db, { category: 'RESOURCE', action: 'Vào ca', target: `Ca ${slot} · ${date}${rostered ? '' : ' · ngoài lịch'}`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/schedule/clock-out',
    ({ db }) => {
      const user = me(db)
      const c = db.clockIns.find((x) => x.userId === user.id && !x.outAt)
      if (!c) fail(409, 'Bạn chưa vào ca.')
      c!.outAt = new Date().toISOString()
      user.personnelStatus = 'OFF_SHIFT'
      audit(db, { category: 'RESOURCE', action: 'Ra ca', target: `Ca ${c!.slot} · ${c!.date}`, result: 'SUCCESS' })
    },
  ],
  [
    'GET',
    '/crew/home',
    ({ db }) => {
      const user = me(db)
      const { crew, unit } = myUnit(db, user)
      const date = shiftDate(new Date())
      const slot = currentSlot(new Date())
      const week = scheduleWeek(db, user, date)
      const todayEntry = week.entries.find((e) => e.state === 'TODAY') ?? week.entries.find((e) => e.state === 'UPCOMING')
      const ci = db.clockIns.find((c) => c.userId === user.id && c.date === date && c.slot === slot && !c.outAt)
      const active = myOrder(db, user)
      const done = unit ? db.orders.filter((o) => o.unitId === unit.id && o.status === 'COMPLETED').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3) : []
      const outcomeText: Record<MissionOutcome, string> = { HANDED_OVER: 'Đã bàn giao tại ', TREATED_ON_SCENE: 'Điều trị tại chỗ, không chuyển viện', NO_PATIENT: 'Hiện trường không có bệnh nhân', REFUSED: 'Bệnh nhân từ chối vận chuyển', DECEASED: 'Tử vong trước khi đến bệnh viện' }
      const home: CrewHome = {
        unit: unit ? unitView(db, unit) : null,
        crew: crew ?? null,
        shift: todayEntry ? { date: todayEntry.date, slot: todayEntry.slot, startsInMin: Math.round((Date.parse(todayEntry.startsAt) - Date.now()) / 60_000), inProgress: todayEntry.state === 'TODAY' } : null,
        clockedInAt: ci?.inAt ?? null,
        activeOrderId: active && active.status !== 'SENT' ? active.id : null,
        pendingOrderId: active?.status === 'SENT' ? active.id : null,
        recent: done.map((o) => {
          const p = db.patients.find((x) => x.incidentId === o.incidentId && x.unitId === o.unitId)
          const h = db.hospitals.find((x) => x.id === p?.hospitalId)
          return { incidentId: o.incidentId, at: o.createdAt, result: o.outcome ? outcomeText[o.outcome] + (o.outcome === 'HANDED_OVER' ? (h?.name ?? 'bệnh viện') : '') : 'Đã kết thúc' }
        }),
      }
      return home
    },
  ],
  ['GET', '/crew/mission', ({ db }) => mission(db, me(db))],
  [
    'POST',
    '/crew/return',
    ({ db }) => {
      const { unit } = myUnit(db, me(db))
      if (!unit || unit.status !== 'RETURNING') fail(409, 'Xe không ở trạng thái đang về trạm.')
      const s = db.stations.find((x) => x.id === unit!.stationId)!
      unit!.status = 'AWAITING_CHECK'
      unit!.returnRoute = null
      unit!.position = s.location
      unit!.positionLabel = `Tại ${s.name}`
      unit!.positionAt = new Date().toISOString()
    },
  ],
  [
    'POST',
    '/crew/orders/:id/accept',
    ({ db, params }) => {
      const user = me(db)
      const o = order(db, params.id, user)
      if (o.status !== 'SENT') fail(409, 'Lệnh này không còn chờ xác nhận.')
      const started = acceptOrder(db, o, user.id)
      const members = crewMemberIds(db, o)
      const pending = members.filter((id) => !o.acceptedBy.includes(id)).map((id) => db.accounts.find((a) => a.id === id)?.displayName ?? '')
      audit(db, { category: 'DISPATCH', action: started ? 'Kíp nhận lệnh' : 'Xác nhận nhận lệnh', target: `${o.id} · #${o.incidentId} · ${members.length - pending.length}/${members.length} thành viên`, result: 'SUCCESS' })
      return { started, pending }
    },
  ],
  [
    'POST',
    '/crew/orders/:id/arrive',
    ({ db, params }) => {
      const user = me(db)
      const o = order(db, params.id, user)
      if (o.status === 'TRANSPORTING') arriveHospital(db, o)
      else arriveScene(db, o)
      audit(db, { category: 'DISPATCH', action: o.status === 'AT_HOSPITAL' ? 'Đến bệnh viện' : 'Đến hiện trường', target: `${o.id} · #${o.incidentId}`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/crew/orders/:id/patient',
    ({ db, params, body }) => {
      const user = me(db)
      requireRole(user, ['DOCTOR'], 'Chỉ bác sĩ được xác minh và gán bệnh nhân cho xe.')
      const o = order(db, params.id, user)
      const p = assignPatient(db, o, body.patientId as string | undefined)
      audit(db, { category: 'PATIENT', action: 'Gán bệnh nhân cho xe', target: `#${o.incidentId} · ${p.label}`, result: 'SUCCESS' })
      return patientView(db, p)
    },
  ],
  [
    'PATCH',
    '/crew/patients/:id',
    ({ db, params, body }) => {
      const user = me(db)
      requireRole(user, ['DOCTOR', 'NURSE'], 'Lái xe không sửa hồ sơ bệnh nhân.')
      const p = db.patients.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy bệnh nhân.')
      if (body.vitals) {
        const v: Vitals = { ...(body.vitals as Vitals), at: new Date().toISOString(), by: user.displayName }
        p.vitalsLog = [v, ...(p.vitalsLog ?? (p.vitals ? [p.vitals] : []))]
        p.vitals = v
      }
      for (const k of ['name', 'age', 'sex', 'summary', 'history'] as const) if (k in body) (p as Record<string, unknown>)[k] = body[k]
      audit(db, { category: 'PATIENT', action: 'Sửa hồ sơ bệnh nhân', target: `#${p.incidentId} · ${body.vitals ? 'sinh hiệu' : 'thông tin'}${user.role === 'NURSE' ? ' (theo y lệnh)' : ''}`, result: 'SUCCESS' })
      return patientView(db, p)
    },
  ],
  [
    'POST',
    '/crew/patients/:id/care',
    ({ db, params, body }) => {
      const user = me(db)
      requireRole(user, ['DOCTOR', 'NURSE'], 'Lái xe không ghi nhật ký xử trí.')
      const p = db.patients.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy bệnh nhân.')
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung xử trí.')
      const lead = db.accounts.find((a) => a.id === myUnit(db, user).crew?.doctorId)
      p.care.unshift({ id: nextId(db, 'care', 'ce-'), at: new Date().toISOString(), text, by: user.role === 'NURSE' ? `${user.displayName} · theo y lệnh ${lead ? 'BS. ' + lead.name.split(' ').pop() : 'BS'}` : user.displayName })
      return patientView(db, p)
    },
  ],
  [
    'GET',
    '/crew/hospital-options',
    ({ db }) => {
      const user = me(db)
      const o = myOrder(db, user) ?? fail(404, 'Bạn không có nhiệm vụ đang mở.')
      const u = db.units.find((x) => x.id === o.unitId)!
      const inc = db.incidents.find((i) => i.id === o.incidentId)!
      return hospitalOptions(db, inc, u.position)
    },
  ],
  [
    'POST',
    '/crew/orders/:id/destination',
    ({ db, params, body }) => {
      const user = me(db)
      requireRole(user, ['DOCTOR', 'NURSE'], 'Lái xe không chọn bệnh viện.')
      const o = order(db, params.id, user)
      const p = db.patients.find((x) => x.incidentId === o.incidentId && x.unitId === o.unitId)
      if (user.role === 'NURSE' && p?.hospitalId) fail(403, 'Chỉ bác sĩ được đổi bệnh viện.')
      chooseHospital(db, o, String(body.hospitalId), user.role === 'NURSE' ? `${user.displayName} (gửi thay BS)` : user.displayName)
    },
  ],
  [
    'POST',
    '/crew/notices/:id/messages',
    ({ db, params, body }) => {
      const user = me(db)
      const n = db.notices.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy thông báo.')
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung.')
      n.messages.push({ id: nextId(db, 'msg', 'm-'), at: new Date().toISOString(), from: 'CREW', author: user.displayName, text })
    },
  ],
  [
    'POST',
    '/crew/orders/:id/outcome',
    ({ db, params, body }) => {
      const user = me(db)
      requireRole(user, ['DOCTOR', 'NURSE'], 'Chỉ bác sĩ hoặc điều dưỡng ghi kết quả nhiệm vụ.')
      const o = order(db, params.id, user)
      const outcome = body.outcome as MissionOutcome
      if (!outcome) fail(400, 'Chọn kết quả nhiệm vụ.')
      if (outcome === 'HANDED_OVER' && o.status !== 'AT_HOSPITAL') fail(409, 'Chỉ chọn "Đã bàn giao" khi xe đã đến bệnh viện.')
      completeOrder(db, o, outcome, user.displayName, { condition: body.condition as Handover['condition'], summary: body.summary as string, receiver: body.receiver as string, note: body.note as string })
    },
  ],
  [
    'POST',
    '/crew/orders/:id/force-majeure',
    ({ db, params, body }) => {
      const user = me(db)
      const o = order(db, params.id, user)
      if (db.replacements.some((r) => r.orderId === o.id && r.status === 'PENDING')) fail(409, 'Đã gửi yêu cầu thay xe, đang chờ trạm xử lý.')
      const u = db.units.find((x) => x.id === o.unitId)!
      // The vehicle stops where it is.
      if (o.route) {
        u.position = positionOnRoute(o.route)
        o.route = null
      }
      u.status = 'FORCE_MAJEURE'
      const near = db.stations.find((s) => distanceKm(s.location, u.position) < 1.2)
      db.replacements.push({ id: nextId(db, 'replacement', 'RR-'), orderId: o.id, unitId: u.id, reason: String(body.reason || 'Bất khả kháng'), locationLabel: `${near ? 'Gần ' + near.name : u.positionLabel} (GPS ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`, needsHelp: !!body.needsHelp, at: new Date().toISOString(), by: user.displayName, status: 'PENDING', replacementOrderId: null })
      audit(db, { category: 'DISPATCH', action: 'Báo bất khả kháng', target: `${o.id} · ${String(body.reason ?? '')}`, result: 'WARN' })
    },
  ],
]
