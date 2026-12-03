import type { Ambulance, ShiftSlot } from '../../types'
import type { AmbulanceView, CrewView, PersonnelView, ShiftWeek, StationOps, StationShiftItem } from '../../views'
import { audit, fail, isActiveOrder, me, nextId } from '../db'
import { addDays, currentSlot, mondayOf, vnDate } from '../../../lib/time'
import type { Db } from '../seed'
import type { RouteDef } from '../server'
import { crewMembers, memberView, unitOptions, unitView } from '../views'

function myStation(db: Db) {
  const u = me(db)
  if (u.role !== 'STATION' || !u.unitId) fail(403, 'Chỉ nhân viên trạm dùng chức năng này.')
  return { user: u, station: db.stations.find((s) => s.id === u.unitId)! }
}

const READINESS: Record<Ambulance['readiness'], string> = { READY: 'Sẵn sàng', MAINTENANCE: 'Bảo dưỡng', BROKEN: 'Hỏng – ngưng hoạt động' }

export function ambulanceView(db: Db, a: Ambulance): AmbulanceView {
  const unit = db.units.find((u) => u.ambulanceId === a.id)
  const crew = unit ? db.crews.find((c) => c.id === unit.crewId) : undefined
  return { ...a, unitCode: unit?.code ?? null, crewName: crew?.name ?? null, members: crewMembers(db, crew?.id ?? null), stationName: db.stations.find((s) => s.id === a.stationId)?.name ?? '' }
}

export function crewView(db: Db, crewId: string): CrewView {
  const c = db.crews.find((x) => x.id === crewId)!
  const unit = db.units.find((u) => u.crewId === c.id)
  const amb = unit ? db.ambulances.find((a) => a.id === unit.ambulanceId) : undefined
  const slots = [
    ['DOCTOR', c.doctorId],
    ['NURSE', c.nurseId],
    ['DRIVER', c.driverId],
  ] as const
  const members = slots
    .map(([slot, id]) => {
      const m = memberView(db, id)
      return m ? { ...m, slot, licenseNo: db.accounts.find((a) => a.id === id)?.licenseNo ?? null } : null
    })
    .filter(Boolean) as CrewView['members']
  return { ...c, members, complete: members.length === 3, unitCode: unit?.code ?? null, plate: amb?.plate ?? null, ambulanceType: amb?.type ?? null, ambulanceState: amb ? READINESS[amb.readiness] : null }
}

export function weekDays(start: string | null) {
  const monday = mondayOf(start || vnDate())
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

function stationWeek(db: Db, stationId: string, start: string | null): ShiftWeek<StationShiftItem> {
  const days = weekDays(start)
  const units = db.units.filter((u) => u.stationId === stationId)
  const item = (id: string): StationShiftItem => {
    const u = units.find((x) => x.id === id)
    return { id, code: u?.code ?? id, label: u ? `${u.code} · ${db.ambulances.find((a) => a.id === u.ambulanceId)?.plate}` : id }
  }
  const need = Math.max(1, Math.floor(units.length / 3))
  const cells = days.flatMap((date) =>
    ([1, 2, 3] as ShiftSlot[]).map((slot) => {
      const s = db.stationShifts.find((x) => x.stationId === stationId && x.date === date && x.slot === slot)
      const ids = s?.unitIds ?? []
      const warnings: string[] = []
      if (ids.length < need) warnings.push(`Thiếu ${need - ids.length}`)
      if (slot === 3) {
        const s2 = db.stationShifts.find((x) => x.stationId === stationId && x.date === date && x.slot === 2)
        const both = ids.filter((id) => s2?.unitIds.includes(id))
        if (both.length) warnings.push(`Trùng ca: ${both.map((id) => item(id).code).join(', ')} trực 16 giờ liên tiếp (vượt 12 giờ/ngày)`)
      }
      return { date, slot, items: ids.map(item), warnings }
    }),
  )
  return { start: days[0], days, cells, options: units.map((u) => item(u.id)) }
}

export const stationRoutes: RouteDef[] = [
  [
    'GET',
    '/station/operations',
    ({ db }) => {
      const { station } = myStation(db)
      const units = db.units.filter((u) => u.stationId === station.id).map((u) => unitView(db, u))
      const ops: StationOps = {
        station,
        slot: currentSlot(new Date()),
        units,
        replacements: db.replacements
          .filter((r) => r.status === 'PENDING' && db.units.find((u) => u.id === r.unitId)?.stationId === station.id)
          .map((r) => {
            const o = db.orders.find((x) => x.id === r.orderId)!
            const inc = db.incidents.find((i) => i.id === o.incidentId)!
            const u = db.units.find((x) => x.id === r.unitId)!
            const p = db.patients.find((x) => x.incidentId === inc.id && x.unitId === u.id)
            return { ...r, incidentId: inc.id, priority: inc.priority, incidentTitle: inc.title, unitCode: u.code, plate: db.ambulances.find((a) => a.id === u.ambulanceId)?.plate ?? '', patientLabel: p ? `${p.label} · ${p.summary}` : null, options: unitOptions(db, u.position, [u.id]) }
          }),
      }
      return ops
    },
  ],
  [
    'POST',
    '/station/replacements/:id/resolve',
    ({ db, params, body }) => {
      const { user } = myStation(db)
      const r = db.replacements.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy yêu cầu.')
      if (r.status !== 'PENDING') fail(409, 'Yêu cầu đã được xử lý.')
      const old = db.orders.find((o) => o.id === r.orderId)!
      const target = db.units.find((u) => u.id === body.unitId) ?? fail(400, 'Chọn đơn vị thay thế.')
      if (!unitOptions(db, target.position).some((o) => o.unitId === target.id)) fail(409, `${target.code} không còn sẵn sàng.`)
      const inc = db.incidents.find((i) => i.id === old.incidentId)!
      const id = nextId(db, 'order', 'DO-')
      const brokenUnit = db.units.find((u) => u.id === old.unitId)!
      const now = new Date()
      db.orders.push({ id, incidentId: inc.id, unitId: target.id, status: 'SENT', note: `Thay ${old.id} (bất khả kháng: ${r.reason})`, createdAt: now.toISOString(), createdBy: user.name, acceptedAt: null, acceptedBy: [], arrivedAt: null, departedAt: null, atHospitalAt: null, completedAt: null, route: null, supersedesId: old.id, supersededById: null, reason: `Thay ${old.id} (bất khả kháng)`, outcome: null, outcomeBy: null })
      old.status = 'SUPERSEDED'
      old.supersededById = id
      old.completedAt = now.toISOString()
      // A patient already on the broken unit moves with the order.
      const p = db.patients.find((x) => x.incidentId === inc.id && x.unitId === brokenUnit.id)
      if (p) p.unitId = target.id
      target.status = 'DISPATCHED'
      target.currentOrderId = id
      target.returnRoute = null
      brokenUnit.currentOrderId = null
      brokenUnit.status = 'OFFLINE'
      r.status = 'RESOLVED'
      r.replacementOrderId = id
      audit(db, { category: 'DISPATCH', action: 'Ra lệnh thay thế', target: `${id} thay ${old.id} · #${inc.id}`, result: 'SUCCESS' })
      return { orderId: id }
    },
  ],
  [
    'POST',
    '/station/units/:id/ready',
    ({ db, params }) => {
      const { station } = myStation(db)
      const u = db.units.find((x) => x.id === params.id && x.stationId === station.id) ?? fail(404, 'Không tìm thấy đơn vị.')
      if (!['AWAITING_CHECK', 'OFFLINE', 'RETURNING'].includes(u.status)) fail(409, 'Đơn vị không ở trạng thái chờ kiểm tra.')
      u.status = 'AVAILABLE'
      u.position = station.location
      u.returnRoute = null
      u.positionLabel = `Tại ${station.name}`
      u.positionAt = new Date().toISOString()
      audit(db, { category: 'RESOURCE', action: 'Đánh dấu đơn vị sẵn sàng', target: `${u.code} · ${station.name}`, result: 'SUCCESS' })
    },
  ],
  ['GET', '/station/ambulances', ({ db }) => db.ambulances.filter((a) => a.stationId === myStation(db).station.id).map((a) => ambulanceView(db, a))],
  [
    'GET',
    '/station/ambulances/:id',
    ({ db, params }) => {
      const { station } = myStation(db)
      const a = db.ambulances.find((x) => x.id === params.id && x.stationId === station.id) ?? fail(404, 'Không tìm thấy xe.')
      return ambulanceView(db, a)
    },
  ],
  [
    'POST',
    '/station/ambulances',
    ({ db, body }) => {
      const { station } = myStation(db)
      const plate = String(body.plate ?? '').trim().toUpperCase()
      if (!/^\d{2}[A-Z]-\d{3}\.\d{2}$/.test(plate)) fail(400, 'Biển số không hợp lệ (vd. 51B-024.17).')
      if (db.ambulances.some((a) => a.plate === plate)) fail(409, 'Biển số đã tồn tại.')
      const a: Ambulance = { id: nextId(db, 'ambulance', 'amb-n'), plate, type: (body.type as Ambulance['type']) ?? 'BLS', stationId: station.id, model: String(body.model ?? ''), equipment: (body.equipment as string[]) ?? [], readiness: 'READY', lastServiceAt: vnDate(), nextServiceAt: addDays(vnDate(), 90), updatedAt: new Date().toISOString(), history: [{ at: new Date().toISOString(), status: 'Thêm xe', note: '' }] }
      db.ambulances.push(a)
      audit(db, { category: 'RESOURCE', action: 'Thêm xe', target: `${plate} · ${station.name}`, result: 'SUCCESS' })
      return ambulanceView(db, a)
    },
  ],
  [
    'PATCH',
    '/station/ambulances/:id',
    ({ db, params, body }) => {
      const { station } = myStation(db)
      const a = db.ambulances.find((x) => x.id === params.id && x.stationId === station.id) ?? fail(404, 'Không tìm thấy xe.')
      const unit = db.units.find((u) => u.ambulanceId === a.id)
      if (body.readiness && body.readiness !== 'READY' && unit && unit.currentOrderId) fail(409, 'Xe đang làm nhiệm vụ, không thể chuyển bảo dưỡng.')
      if (body.type) a.type = body.type as Ambulance['type']
      if (body.equipment) a.equipment = body.equipment as string[]
      if (body.model !== undefined) a.model = String(body.model)
      if (body.readiness && body.readiness !== a.readiness) {
        a.readiness = body.readiness as Ambulance['readiness']
        a.history.unshift({ at: new Date().toISOString(), status: READINESS[a.readiness], note: String(body.note ?? '') })
        // Maintenance unpairs the unit immediately so it drops out of dispatcher suggestions.
        if (a.readiness !== 'READY' && unit) db.units.splice(db.units.indexOf(unit), 1)
      }
      a.updatedAt = new Date().toISOString()
      audit(db, { category: 'RESOURCE', action: 'Cập nhật xe', target: `${a.plate}${body.readiness ? ' → ' + READINESS[a.readiness] : ''}`, result: 'SUCCESS' })
      return ambulanceView(db, a)
    },
  ],
  [
    'GET',
    '/station/personnel',
    ({ db }) => {
      const { station } = myStation(db)
      return db.accounts
        .filter((a) => a.unitId === station.id && ['DOCTOR', 'NURSE', 'DRIVER'].includes(a.role))
        .map((a): PersonnelView => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, phone: a.phone, certificate: a.certificate, personnelStatus: a.personnelStatus, leaveUntil: a.leaveUntil, position: a.position, licenseNo: a.licenseNo, status: a.status, username: a.username, failedAttempts: a.failedAttempts, crewName: db.crews.find((c) => [c.doctorId, c.nurseId, c.driverId].includes(a.id))?.name ?? null }))
    },
  ],
  [
    'PATCH',
    '/station/personnel/:id',
    ({ db, params, body }) => {
      const { station } = myStation(db)
      const a = db.accounts.find((x) => x.id === params.id && x.unitId === station.id) ?? fail(404, 'Không tìm thấy nhân sự.')
      if (body.certificate) a.certificate = body.certificate as typeof a.certificate
      if (body.licenseNo !== undefined) a.licenseNo = String(body.licenseNo)
      if (body.personnelStatus) a.personnelStatus = body.personnelStatus as typeof a.personnelStatus
      if (a.personnelStatus === 'INCOMPLETE' && a.certificate) a.personnelStatus = 'OFF_SHIFT'
      audit(db, { category: 'RESOURCE', action: 'Cập nhật hồ sơ nhân sự', target: `${a.displayName}`, result: 'SUCCESS' })
    },
  ],
  ['GET', '/station/crews', ({ db }) => db.crews.filter((c) => c.stationId === myStation(db).station.id).map((c) => crewView(db, c.id))],
  ['GET', '/station/crews/:id', ({ db, params }) => (myStation(db), crewView(db, params.id))],
  [
    'GET',
    '/station/crews/:id/shifts',
    ({ db, params }) => {
      const { station } = myStation(db)
      const unit = db.units.find((u) => u.crewId === params.id)
      const today = vnDate()
      return db.stationShifts
        .filter((s) => s.stationId === station.id && s.date >= today && unit && s.unitIds.includes(unit.id))
        .sort((a, b) => a.date.localeCompare(b.date) || a.slot - b.slot)
        .slice(0, 6)
        .map((s) => ({ date: s.date, slot: s.slot, unit: `${unit!.code} · ${db.ambulances.find((a) => a.id === unit!.ambulanceId)?.plate}`, state: s.date === today && s.slot === currentSlot(new Date()) ? 'Đang trực' : 'Sắp tới' }))
    },
  ],
  [
    'POST',
    '/station/crews',
    ({ db }) => {
      const { user, station } = myStation(db)
      const used = new Set(db.crews.map((c) => c.name.slice(-1)))
      const letter = 'ABCDEFGHIKLMNOPQRSTUVXYZ'.split('').find((l) => !used.has(l)) ?? 'Z'
      const c = { id: nextId(db, 'crew', 'crew-n'), name: `Kíp ${letter}`, stationId: station.id, doctorId: null, nurseId: null, driverId: null, createdBy: user.name }
      db.crews.push(c)
      return crewView(db, c.id)
    },
  ],
  [
    'PUT',
    '/station/crews/:id',
    ({ db, params, body }) => {
      const { station } = myStation(db)
      const c = db.crews.find((x) => x.id === params.id && x.stationId === station.id) ?? fail(404, 'Không tìm thấy kíp.')
      const unit = db.units.find((u) => u.crewId === c.id)
      if (unit?.currentOrderId) fail(409, 'Kíp đang làm nhiệm vụ, không thể đổi thành viên.')
      for (const [key, role] of [
        ['doctorId', 'DOCTOR'],
        ['nurseId', 'NURSE'],
        ['driverId', 'DRIVER'],
      ] as const) {
        if (!(key in body)) continue
        const id = (body[key] as string | null) || null
        if (id) {
          const a = db.accounts.find((x) => x.id === id)
          if (!a || a.role !== role || a.unitId !== station.id) fail(400, 'Nhân sự không đúng vai trò hoặc không thuộc trạm.')
          const other = db.crews.find((x) => x.id !== c.id && [x.doctorId, x.nurseId, x.driverId].includes(id))
          if (other) fail(409, `${a!.displayName} đã thuộc ${other.name}. Một người chỉ thuộc một kíp.`)
        }
        c[key] = id
      }
      if (unit && !(c.doctorId && c.nurseId && c.driverId)) db.units.splice(db.units.indexOf(unit), 1)
      audit(db, { category: 'RESOURCE', action: 'Sửa kíp', target: `${c.name} · ${station.name}`, result: 'SUCCESS' })
      return crewView(db, c.id)
    },
  ],
  [
    'GET',
    '/station/units',
    ({ db }) => {
      const { station } = myStation(db)
      const days = weekDays(null)
      return db.units
        .filter((u) => u.stationId === station.id)
        .map((u) => ({ ...unitView(db, u), shiftsThisWeek: db.stationShifts.filter((s) => s.stationId === station.id && days.includes(s.date) && s.unitIds.includes(u.id)).length }))
    },
  ],
  [
    'POST',
    '/station/units',
    ({ db, body }) => {
      const { station } = myStation(db)
      const a = db.ambulances.find((x) => x.id === body.ambulanceId && x.stationId === station.id) ?? fail(400, 'Chọn xe.')
      const c = db.crews.find((x) => x.id === body.crewId && x.stationId === station.id) ?? fail(400, 'Chọn kíp.')
      if (a.readiness !== 'READY') fail(409, 'Chỉ ghép được xe đang Sẵn sàng.')
      if (!(c.doctorId && c.nurseId && c.driverId)) fail(409, 'Kíp chưa đủ 3 vai trò.')
      if (db.units.some((u) => u.ambulanceId === a.id || u.crewId === c.id)) fail(409, 'Xe hoặc kíp đã thuộc một đơn vị khác.')
      const code = `U-${c.name.slice(-1)}`
      db.units.push({ id: db.units.some((u) => u.id === code) ? nextId(db, 'unit', 'U-N') : code, code, stationId: station.id, ambulanceId: a.id, crewId: c.id, status: 'AVAILABLE', position: station.location, positionAt: new Date().toISOString(), positionLabel: `Tại ${station.name}`, currentOrderId: null, returnRoute: null })
      audit(db, { category: 'RESOURCE', action: 'Ghép đơn vị', target: `${code} · ${a.plate} + ${c.name}`, result: 'SUCCESS' })
    },
  ],
  [
    'DELETE',
    '/station/units/:id',
    ({ db, params }) => {
      const { station } = myStation(db)
      const u = db.units.find((x) => x.id === params.id && x.stationId === station.id) ?? fail(404, 'Không tìm thấy đơn vị.')
      if (u.currentOrderId || db.orders.some((o) => o.unitId === u.id && isActiveOrder(o))) fail(409, 'Đơn vị đang làm nhiệm vụ.')
      db.units.splice(db.units.indexOf(u), 1)
      audit(db, { category: 'RESOURCE', action: 'Gỡ ghép đơn vị', target: `${u.code} · ${station.name}`, result: 'SUCCESS' })
    },
  ],
  ['GET', '/station/shifts', ({ db, query }) => stationWeek(db, myStation(db).station.id, query.get('start'))],
  [
    'PUT',
    '/station/shifts',
    ({ db, body }) => {
      const { station } = myStation(db)
      const date = String(body.date)
      const slot = Number(body.slot) as ShiftSlot
      const ids = (body.unitIds as string[]) ?? []
      let s = db.stationShifts.find((x) => x.stationId === station.id && x.date === date && x.slot === slot)
      if (!s) db.stationShifts.push((s = { id: `ss-${station.id}-${date}-${slot}`, stationId: station.id, date, slot, unitIds: [] }))
      s.unitIds = ids
      audit(db, { category: 'RESOURCE', action: 'Lập lịch ca trực', target: `${station.name} · ${date} ca ${slot} · ${ids.length} đơn vị`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/station/shifts/copy-previous',
    ({ db, body }) => {
      const { station } = myStation(db)
      const days = weekDays(String(body.start ?? ''))
      for (const date of days) {
        const prev = addDays(date, -7)
        for (const slot of [1, 2, 3] as ShiftSlot[]) {
          const src = db.stationShifts.find((x) => x.stationId === station.id && x.date === prev && x.slot === slot)
          let s = db.stationShifts.find((x) => x.stationId === station.id && x.date === date && x.slot === slot)
          if (!s) db.stationShifts.push((s = { id: `ss-${station.id}-${date}-${slot}`, stationId: station.id, date, slot, unitIds: [] }))
          s.unitIds = [...(src?.unitIds ?? [])]
        }
      }
      audit(db, { category: 'RESOURCE', action: 'Sao chép lịch tuần trước', target: `${station.name} · tuần ${days[0]}`, result: 'SUCCESS' })
    },
  ],
  ['GET', '/station/profile', ({ db }) => myStation(db).station],
  [
    'PATCH',
    '/station/profile',
    ({ db, body }) => {
      const { user, station } = myStation(db)
      if (Array.isArray(body.contacts)) station.contacts = body.contacts as typeof station.contacts
      if (body.status) {
        station.status = body.status as typeof station.status
        // Suspending the station takes its idle units out of the suggestions.
        for (const u of db.units.filter((x) => x.stationId === station.id && !x.currentOrderId)) u.status = station.status === 'SUSPENDED' ? 'OFFLINE' : u.status === 'OFFLINE' ? 'AVAILABLE' : u.status
      }
      station.updatedAt = new Date().toISOString()
      station.updatedBy = user.name
      audit(db, { category: 'RESOURCE', action: 'Cập nhật thông tin trạm', target: `${station.name}${body.status ? ' · ' + (station.status === 'ACTIVE' ? 'Hoạt động' : 'Tạm ngưng') : ''}`, result: 'SUCCESS' })
      return station
    },
  ],
]

