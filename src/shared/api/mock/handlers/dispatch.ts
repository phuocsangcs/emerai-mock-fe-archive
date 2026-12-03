import type { Incident, Patient, Priority } from '../../types'
import { belowFloor, complaintName, criterion } from '../../../lib/triage'
import type { CallView, CloseCheck, DashboardData, StationView } from '../../views'
import { audit, fail, isActiveOrder, me, nextId, sendHome } from '../db'
import { distanceKm } from '../geo'
import type { Db } from '../seed'
import { playScript, scriptFor } from '../scripts'
import type { RouteDef } from '../server'
import { hospitalView, incidentDetail, incidentSummary, unitOptions, unitView } from '../views'

const incident = (db: Db, id: string) => db.incidents.find((i) => i.id === id) ?? fail(404, `Không tìm thấy sự cố #${id}.`)

const PRIORITY_RANK: Record<Priority, number> = { P1: 0, P2: 1, P3: 2, P4: 3 }

export function stationViews(db: Db): StationView[] {
  return db.stations.map((s) => {
    const units = db.units.filter((u) => u.stationId === s.id)
    return {
      ...s,
      units: units.length,
      available: units.filter((u) => u.status === 'AVAILABLE').length,
      ambulances: db.ambulances.filter((a) => a.stationId === s.id).length,
      personnel: db.accounts.filter((a) => a.unitId === s.id && ['DOCTOR', 'NURSE', 'DRIVER'].includes(a.role)).length,
      staffName: db.accounts.find((a) => a.unitId === s.id && a.role === 'STATION')?.name ?? null,
    }
  })
}

function callView(db: Db, id: string): CallView {
  const c = db.calls.find((x) => x.id === id) ?? fail(404, 'Không tìm thấy cuộc gọi.')
  const heard = playScript(scriptFor(c.id), c.startedAt, c.endedAt)
  const dup = heard.geocoded && !c.incidentId ? db.incidents.find((i) => i.status === 'OPEN' && distanceKm(i.location, heard.geocoded!.location) < 0.2) : undefined
  return {
    id: c.id,
    startedAt: c.startedAt,
    endedAt: c.endedAt,
    desk: c.desk,
    incidentId: c.incidentId,
    ...heard,
    duplicate: dup ? { incidentId: dup.id, title: dup.title, reason: `Cùng địa chỉ ${dup.address.split(',')[0]} · tạo ${Math.max(1, Math.round((Date.now() - Date.parse(dup.createdAt)) / 60_000))} phút trước · ${dup.calls.length} cuộc gọi` } : null,
  }
}

const BREATHING = ['NORMAL', 'ABNORMAL', 'NOT_BREATHING', 'UNKNOWN']
const YES_NO = ['YES', 'NO', 'UNKNOWN']

/** Case fields the intake screen sends, on create and on every later update while the call runs. */
function applyIntake(db: Db, i: Incident, body: Record<string, unknown>) {
  const str = (k: string) => (body[k] === undefined ? undefined : String(body[k] ?? ''))
  const set = <K extends keyof Incident>(k: K, v: Incident[K] | undefined) => {
    if (v !== undefined) i[k] = v
  }
  set('callerName', str('callerName'))
  if (body.callerPhone !== undefined) i.callerPhone = String(body.callerPhone ?? '').replace(/\D/g, '')
  set('callerRelation', str('callerRelation'))
  set('reason', str('reason'))
  set('symptoms', str('symptoms'))
  set('dispatcherNote', str('note'))
  if (body.hazards !== undefined) i.hazards = String(body.hazards || 'Không có nguy hiểm')
  if (body.address) i.address = String(body.address)
  if (body.location) i.location = body.location as Incident['location']
  if (body.complaintCode !== undefined) {
    i.complaintCode = (body.complaintCode as string) || null
    const name = complaintName(i.complaintCode)
    if (name) i.title = name
  }
  if (body.breathing !== undefined) i.breathing = BREATHING.includes(String(body.breathing)) ? (body.breathing as Incident['breathing']) : null
  if (body.conscious !== undefined) i.conscious = YES_NO.includes(String(body.conscious)) ? (body.conscious as Incident['conscious']) : null
  if (body.severeBleeding !== undefined) i.severeBleeding = YES_NO.includes(String(body.severeBleeding)) ? (body.severeBleeding as Incident['severeBleeding']) : null
  if (Array.isArray(body.criteria)) i.criteria = (body.criteria as string[]).filter((c) => criterion(c))
  if (body.priority) {
    const p = body.priority as Priority
    const floor = i.criteria.reduce<Priority>((f, c) => (PRIORITY_RANK[criterion(c)!.floor] < PRIORITY_RANK[f] ? criterion(c)!.floor : f), 'P4')
    const reason = String(body.priorityOverrideReason ?? '').trim()
    if (belowFloor(p, floor) && !reason) fail(400, `Mức đã chọn thấp hơn mức sàn ${floor} theo tiêu chí đã xác nhận. Ghi lý do hạ mức.`)
    i.priority = p
    i.priorityOverrideReason = belowFloor(p, floor) ? reason : null
    for (const pt of db.patients.filter((x) => x.incidentId === i.id && !x.verified)) pt.priority = p
  }
  if (body.estimatedPatients !== undefined) {
    const n = Math.max(1, Number(body.estimatedPatients) || 1)
    i.estimatedPatients = n
    const have = db.patients.filter((x) => x.incidentId === i.id).length
    for (let k = have + 1; k <= n; k++) db.patients.push(newPatient(db, i, k, 'Sơ bộ từ cuộc gọi'))
  }
  const first = db.patients.find((x) => x.incidentId === i.id && x.label === 'Bệnh nhân 1' && !x.verified)
  if (first && body.symptoms) first.summary = String(body.symptoms)
}

const newPatient = (db: Db, i: Incident, k: number, summary: string): Patient => ({ id: nextId(db, 'patient', 'p-new-'), incidentId: i.id, label: `Bệnh nhân ${k}`, name: null, age: null, sex: null, summary, history: '', priority: i.priority, verified: false, unitId: null, hospitalId: null, vitals: null, vitalsLog: [], care: [], outcome: null })

// ---------- Routes ----------

export const dispatchRoutes: RouteDef[] = [
  [
    'GET',
    '/dashboard',
    ({ db }) => {
      me(db)
      const open = db.incidents.filter((i) => i.status === 'OPEN')
      const incidents = open.map((i) => incidentSummary(db, i)).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt.localeCompare(b.createdAt))
      const units = db.units.map((u) => unitView(db, u))
      const onDuty = units.filter((u) => u.onShift && u.status !== 'OFFLINE')
      const avail = onDuty.filter((u) => u.status === 'AVAILABLE')
      const etas = db.orders.filter((o) => isActiveOrder(o) && o.route?.purpose === 'SCENE').map((o) => o.route!.etaMinutes)
      const stations = stationViews(db)
      const data: DashboardData = {
        incidents,
        units,
        hospitals: db.hospitals.filter((h) => h.activation === 'ACTIVE').map((h) => hospitalView(db, h)),
        stats: { open: open.length, p1: open.filter((i) => i.priority === 'P1').length, available: avail.length, total: onDuty.length, emptyStations: stations.filter((s) => s.available === 0).length, avgEta: etas.length ? etas.reduce((a, b) => a + b, 0) / etas.length : 0 },
        alerts: db.orders
          .filter((o) => o.supersedesId && isActiveOrder(o))
          .map((o) => {
            const u = db.units.find((x) => x.id === o.unitId)!
            const old = db.units.find((x) => x.id === db.orders.find((x) => x.id === o.supersedesId)?.unitId)
            return { text: `${db.stations.find((s) => s.id === u.stationId)?.name} cử ${u.code} thay ${old?.code} (bất khả kháng) · #${o.incidentId}`, incidentId: o.incidentId }
          }),
      }
      return data
    },
  ],
  [
    'GET',
    '/incidents',
    ({ db, query }) => {
      me(db)
      const q = (query.get('q') ?? '').toLowerCase()
      return db.incidents
        .map((i) => incidentSummary(db, i))
        .filter((i) => !q || [i.id, i.title, i.address, i.callerPhone].some((s) => s.toLowerCase().includes(q)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
  ],
  ['GET', '/incidents/:id', ({ db, params }) => (me(db), incidentDetail(db, incident(db, params.id)))],
  ['GET', '/incidents/:id/unit-options', ({ db, params }) => (me(db), unitOptions(db, incident(db, params.id).location))],
  [
    'POST',
    '/incidents/:id/orders',
    ({ db, params, body }) => {
      const user = me(db)
      const i = incident(db, params.id)
      if (i.status !== 'OPEN') fail(409, 'Sự cố đã đóng hoặc huỷ, không thể tạo lệnh mới.')
      if (i.priority === 'P4') fail(409, 'Mức Tư vấn không xuất xe. Đổi mức ưu tiên nếu cần điều xe.')
      const ids = (body.unitIds as string[]) ?? []
      if (!ids.length) fail(400, 'Chọn ít nhất một đơn vị.')
      const allowed = unitOptions(db, i.location).map((o) => o.unitId)
      const recommended = unitOptions(db, i.location)[0]?.unitId
      const created: string[] = []
      for (const unitId of ids) {
        if (!allowed.includes(unitId)) fail(409, `Đơn vị ${db.units.find((u) => u.id === unitId)?.code} không còn sẵn sàng. Tải lại danh sách.`)
        const u = db.units.find((x) => x.id === unitId)!
        const id = nextId(db, 'order', 'DO-')
        db.orders.push({ id, incidentId: i.id, unitId, status: 'SENT', note: String(body.note ?? ''), createdAt: new Date().toISOString(), createdBy: user.name, acceptedAt: null, acceptedBy: [], arrivedAt: null, departedAt: null, atHospitalAt: null, completedAt: null, route: null, supersedesId: null, supersededById: null, reason: null, outcome: null, outcomeBy: null })
        u.status = 'DISPATCHED'
        u.currentOrderId = id
        u.returnRoute = null
        created.push(id)
        audit(db, { category: 'DISPATCH', action: 'Điều xe', target: `#${i.id} → ${db.ambulances.find((a) => a.id === u.ambulanceId)?.plate} (${id})${recommended && unitId !== recommended && ids.length === 1 ? ' · khác đề xuất' : ''}`, result: 'SUCCESS' })
      }
      return { orderIds: created }
    },
  ],
  [
    'GET',
    '/incidents/:id/close-check',
    ({ db, params }) => {
      me(db)
      const i = incident(db, params.id)
      const orders = db.orders.filter((o) => o.incidentId === i.id)
      const patients = db.patients.filter((p) => p.incidentId === i.id)
      const verified = patients.filter((p) => p.verified)
      const active = orders.filter(isActiveOrder)
      const blockers: string[] = []
      if (active.length) blockers.push(`${active.length} lệnh chưa kết thúc (${active.map((o) => db.units.find((u) => u.id === o.unitId)?.code).join(', ')})`)
      const noOutcome = verified.filter((p) => !p.outcome)
      if (noOutcome.length) blockers.push(`${noOutcome.map((p) => p.label).join(', ')} chưa có kết quả`)
      if (!orders.length && i.priority !== 'P4') blockers.push('Sự cố chưa có lệnh điều động nào. Dùng "Huỷ sự cố" nếu không cần cấp cứu.')
      const outcomeText = { HANDED_OVER: 'Bàn giao', TREATED_ON_SCENE: 'Xử trí xong tại hiện trường', NO_PATIENT: 'Không có bệnh nhân', REFUSED: 'Từ chối vận chuyển', DECEASED: 'Tử vong trước khi đến BV' }
      const res: CloseCheck = {
        canClose: blockers.length === 0,
        blockers,
        patientsDone: `${verified.filter((p) => p.outcome).length}/${verified.length} đã có kết quả`,
        ordersDone: `${orders.filter((o) => !isActiveOrder(o)).length}/${orders.length} đã kết thúc${orders.some((o) => o.status === 'SUPERSEDED') ? ` (${orders.filter((o) => o.status === 'SUPERSEDED').length} đã thay thế)` : ''}`,
        estimate: `${i.estimatedPatients} ${i.estimatedPatients > 1 ? 'nạn nhân' : 'bệnh nhân'}${i.estimatedPatients !== verified.length ? ` · chênh ${Math.abs(i.estimatedPatients - verified.length)} so với xác nhận` : ''}`,
        lines: verified.map((p) => {
          const u = db.units.find((x) => x.id === p.unitId)
          const h = db.hospitals.find((x) => x.id === p.hospitalId)
          const o = orders.find((x) => x.unitId === p.unitId && x.status === 'COMPLETED')
          return { label: `${p.label} · ${u?.code ?? '—'}`, value: p.outcome ? `${outcomeText[p.outcome]}${p.outcome === 'HANDED_OVER' && h ? ' ' + h.name : ''}${o?.completedAt ? ' ' + new Date(o.completedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}` : 'Chưa có kết quả' }
        }),
      }
      return res
    },
  ],
  [
    'POST',
    '/incidents/:id/close',
    ({ db, params, body }) => {
      me(db)
      const i = incident(db, params.id)
      const active = db.orders.filter((o) => o.incidentId === i.id && isActiveOrder(o))
      if (active.length) fail(409, 'Còn lệnh điều động chưa kết thúc.')
      i.status = 'CLOSED'
      i.closedAt = new Date().toISOString()
      i.closeNote = String(body.note ?? '')
      if (body.advice) i.adviceGiven = String(body.advice)
      audit(db, { category: 'CASE', action: 'Đóng sự cố', target: `#${i.id}${i.closeNote ? ' · ' + i.closeNote : ''}`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/incidents/:id/cancel',
    ({ db, params, body }) => {
      me(db)
      const i = incident(db, params.id)
      if (i.status !== 'OPEN') fail(409, 'Sự cố đã kết thúc.')
      if (!body.reason) fail(400, 'Chọn lý do huỷ.')
      i.status = 'CANCELLED'
      i.closedAt = new Date().toISOString()
      i.cancelReason = String(body.reason)
      i.cancelNote = String(body.note ?? '')
      for (const o of db.orders.filter((x) => x.incidentId === i.id && isActiveOrder(x))) {
        o.status = 'CANCELLED'
        o.completedAt = i.closedAt
        sendHome(db, o.unitId)
      }
      for (const n of db.notices.filter((x) => x.incidentId === i.id && (x.status === 'SENT' || x.status === 'OPENED'))) {
        n.status = 'WITHDRAWN'
        n.withdrawnAt = i.closedAt
        n.withdrawReason = 'Sự cố đã bị huỷ'
      }
      audit(db, { category: 'CASE', action: 'Huỷ sự cố', target: `#${i.id} · lý do: ${i.cancelReason}${i.cancelNote ? ' · ' + i.cancelNote : ''}`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/incidents',
    ({ db, body }) => {
      const user = me(db)
      const id = nextId(db, 'incident', 'C-')
      const now = new Date().toISOString()
      const call = body.callId ? db.calls.find((c) => c.id === body.callId) : undefined
      if (call?.incidentId) fail(409, `Cuộc gọi đã tạo ca #${call.incidentId}.`)
      if (call) call.incidentId = id
      if (!body.priority) fail(400, 'Cần phân loại trước khi tạo ca.')
      const inc: Incident = {
        id,
        priority: 'P3',
        title: 'Ca mới',
        reason: '',
        complaintCode: null,
        breathing: null,
        conscious: null,
        severeBleeding: null,
        criteria: [],
        priorityOverrideReason: null,
        callActive: !!call && !call.endedAt,
        adviceGiven: null,
        symptoms: '',
        hazards: 'Không có nguy hiểm',
        address: '',
        location: { lat: 10.7769, lng: 106.7009 },
        callerName: '',
        callerPhone: '',
        callerRelation: '',
        estimatedPatients: 1,
        status: 'OPEN',
        createdAt: now,
        createdBy: user.name,
        calls: [{ id: call?.id ?? `call-${id}`, at: call?.startedAt ?? now, by: user.name }],
        aiTriage: null,
        dispatcherNote: String(body.note ?? ''),
        cancelReason: null,
        cancelNote: null,
        closedAt: null,
        closeNote: null,
      }
      if (!body.address) fail(400, 'Cần địa chỉ sự cố.')
      db.patients.push({ ...newPatient(db, inc, 1, String(body.symptoms || body.reason || 'Sơ bộ từ cuộc gọi')), name: (body.patientName as string) ?? null, age: (body.patientAge as number) ?? null })
      applyIntake(db, inc, { ...body, estimatedPatients: body.estimatedPatients ?? 1 })
      db.incidents.push(inc)
      audit(db, { category: 'CASE', action: 'Tạo ca', target: `#${id} · ${inc.priority} · ${inc.title}${inc.callActive ? ' · cuộc gọi vẫn tiếp tục' : ''}`, result: 'SUCCESS' })
      return { id }
    },
  ],
  [
    'PATCH',
    '/incidents/:id',
    ({ db, params, body }) => {
      me(db)
      const i = incident(db, params.id)
      if (i.status !== 'OPEN') fail(409, 'Ca đã đóng hoặc huỷ.')
      const before = i.priority
      applyIntake(db, i, body)
      if (i.priority !== before) audit(db, { category: 'CASE', action: 'Đổi mức ưu tiên', target: `#${i.id} · ${before} → ${i.priority}${i.priorityOverrideReason ? ' · lý do: ' + i.priorityOverrideReason : ''}`, result: 'SUCCESS' })
      return { id: i.id }
    },
  ],
  [
    'POST',
    '/incidents/:id/calls',
    ({ db, params, body }) => {
      const user = me(db)
      const i = incident(db, params.id)
      const call = db.calls.find((c) => c.id === body.callId)
      const now = new Date().toISOString()
      if (call) {
        call.endedAt ??= now
        call.incidentId = i.id
      }
      i.calls.push({ id: call?.id ?? nextId(db, 'call', 'call-'), at: call?.startedAt ?? now, by: user.name })
      audit(db, { category: 'CASE', action: 'Gắn cuộc gọi vào sự cố', target: `#${i.id}`, result: 'SUCCESS' })
      return { id: i.id }
    },
  ],
  [
    'POST',
    '/calls',
    ({ db }) => {
      const user = me(db)
      const id = nextId(db, 'call', 'CALL-')
      db.calls.push({ id, startedAt: new Date().toISOString(), endedAt: null, desk: 'Bàn điều phối 3', by: user.id, incidentId: null })
      return callView(db, id)
    },
  ],
  ['GET', '/calls/:id', ({ db, params }) => (me(db), callView(db, params.id))],
  [
    'POST',
    '/calls/:id/end',
    ({ db, params }) => {
      const c = db.calls.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy cuộc gọi.')
      c.endedAt ??= new Date().toISOString()
      const i = db.incidents.find((x) => x.id === c.incidentId)
      if (i) i.callActive = false
      return callView(db, c.id)
    },
  ],
  [
    'POST',
    '/calls/:id/abandon',
    ({ db, params, body }) => {
      const c = db.calls.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy cuộc gọi.')
      c.endedAt ??= new Date().toISOString()
      audit(db, { category: 'CASE', action: 'Bỏ cuộc gọi', target: `${c.id} · ${String(body.reason ?? 'không tạo sự cố')}`, result: 'SUCCESS' })
    },
  ],
  [
    'GET',
    '/fleet',
    ({ db }) => (me(db), { units: db.units.map((u) => unitView(db, u)), stations: stationViews(db) }),
  ],
  ['GET', '/hospitals', ({ db }) => (me(db), db.hospitals.filter((h) => h.activation === 'ACTIVE').map((h) => hospitalView(db, h)))],
  [
    'GET',
    '/hospitals/:id',
    ({ db, params }) => {
      me(db)
      const h = db.hospitals.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy bệnh viện.')
      return {
        ...hospitalView(db, h),
        reports: db.reports.filter((r) => r.hospitalId === h.id).sort((a, b) => b.at.localeCompare(a.at)),
        accounts: db.accounts.filter((a) => a.unitId === h.id).map(({ id, name, position, status }) => ({ id, name, position, status })),
        distanceKm: Math.round(distanceKm({ lat: 10.7769, lng: 106.6669 }, h.location) * 10) / 10,
      }
    },
  ],
]
