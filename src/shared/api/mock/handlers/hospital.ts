import type { Facility, HospitalLoad, ReceivingNotice } from '../../types'
import type { NoticeView } from '../../views'
import { audit, fail, me, nextId } from '../db'
import type { Db } from '../seed'
import type { RouteDef } from '../server'
import { hospitalView } from '../views'

const LOAD_LABEL: Record<HospitalLoad, string> = { NORMAL: 'Bình thường', BUSY: 'Đông', OVERLOADED: 'Quá tải', SUSPENDED: 'Tạm ngưng nhận' }

function myHospital(db: Db) {
  const u = me(db)
  if (u.role !== 'HOSPITAL' || !u.unitId) fail(403, 'Chỉ nhân viên bệnh viện dùng chức năng này.')
  return { user: u, hospital: db.hospitals.find((h) => h.id === u.unitId)! }
}

function noticeView(db: Db, n: ReceivingNotice): NoticeView {
  const inc = db.incidents.find((i) => i.id === n.incidentId)!
  const p = db.patients.find((x) => x.id === n.patientId)
  const o = db.orders.find((x) => x.id === n.orderId)
  const u = db.units.find((x) => x.id === o?.unitId)
  const crew = db.crews.find((c) => c.id === u?.crewId)
  const name = (id?: string | null) => db.accounts.find((a) => a.id === id)?.displayName ?? ''
  const outcomeLabel =
    n.status === 'HANDED_OVER' ? 'Đã bàn giao' : n.status === 'WITHDRAWN' ? `Đã rút · ${n.withdrawReason ?? ''}` : n.status === 'OPENED' ? 'Đang đến' : 'Chưa tiếp nhận'
  return {
    ...n,
    priority: inc.priority,
    plate: db.ambulances.find((a) => a.id === u?.ambulanceId)?.plate ?? '',
    crewLead: name(crew?.doctorId),
    crewNurse: name(crew?.nurseId),
    vitals: p?.vitals ?? null,
    vitalsLog: p ? (p.vitalsLog ?? (p.vitals ? [p.vitals] : [])) : [],
    care: p?.care ?? [],
    patientLabel: p?.summary ?? '',
    patient: p ? { label: p.label, name: p.name, age: p.age, sex: p.sex, history: p.history } : null,
    incidentTitle: inc.title,
    incident: inc,
    handover: db.handovers.find((h) => h.noticeId === n.id) ?? null,
    outcomeLabel: (() => {
      const h = db.handovers.find((x) => x.noticeId === n.id)
      return h?.status === 'PENDING' ? 'Chờ ký nhận bàn giao' : h?.status === 'DISPUTED' ? 'Bàn giao có ý kiến khác' : outcomeLabel
    })(),
  }
}

function myHandover(db: Db, id: string) {
  const { user, hospital } = myHospital(db)
  const h = db.handovers.find((x) => x.id === id) ?? fail(404, 'Không tìm thấy bàn giao.')
  const n = db.notices.find((x) => x.id === h.noticeId)
  if (n?.hospitalId !== hospital.id) fail(403, 'Bàn giao không thuộc bệnh viện của bạn.')
  if (h.status !== 'PENDING') fail(409, 'Bàn giao đã được xử lý.')
  return { user, hospital, h }
}

export const hospitalRoutes: RouteDef[] = [
  [
    'POST',
    '/hospital/handovers/:id/sign',
    ({ db, params }) => {
      const { user, hospital, h } = myHandover(db, params.id)
      h.status = 'COMPLETED'
      h.receivedBy = user.name
      h.receivedAt = new Date().toISOString()
      h.receiverName ??= user.name
      audit(db, { category: 'PATIENT', action: 'Ký nhận bàn giao', target: `#${h.incidentId} · ${hospital.name}`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/hospital/handovers/:id/dispute',
    ({ db, params, body }) => {
      const { hospital, h } = myHandover(db, params.id)
      const note = String(body.note ?? '').trim()
      if (!note) fail(400, 'Ghi lý do không đồng ý.')
      h.status = 'DISPUTED'
      h.disputeNote = note
      audit(db, { category: 'PATIENT', action: 'Không đồng ý bàn giao', target: `#${h.incidentId} · ${hospital.name} · ${note}`, result: 'WARN' })
    },
  ],
  [
    'GET',
    '/hospital/notices',
    ({ db }) => {
      const { hospital } = myHospital(db)
      const recent = Date.now() - 3 * 3_600_000
      return db.notices
        .filter((n) => n.hospitalId === hospital.id && (n.status === 'SENT' || n.status === 'OPENED' || (n.status === 'WITHDRAWN' && Date.parse(n.withdrawnAt!) > recent) || db.handovers.some((h) => h.noticeId === n.id && h.status !== 'COMPLETED')))
        .sort((a, b) => Number(a.status === 'WITHDRAWN') - Number(b.status === 'WITHDRAWN') || a.etaAt.localeCompare(b.etaAt))
        .map((n) => noticeView(db, n))
    },
  ],
  [
    'GET',
    '/hospital/history',
    ({ db, query }) => {
      const { hospital } = myHospital(db)
      const q = (query.get('q') ?? '').toLowerCase()
      return db.notices
        .filter((n) => n.hospitalId === hospital.id && (n.status === 'HANDED_OVER' || n.status === 'WITHDRAWN') && !db.handovers.some((h) => h.noticeId === n.id && h.status !== 'COMPLETED'))
        .map((n) => noticeView(db, n))
        .filter((n) => !q || [n.incidentId, n.plate, n.patientLabel].some((s) => s.toLowerCase().includes(q)))
        .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
    },
  ],
  [
    'GET',
    '/hospital/notices/:id',
    ({ db, params }) => {
      const { hospital } = myHospital(db)
      const n = db.notices.find((x) => x.id === params.id && x.hospitalId === hospital.id) ?? fail(404, 'Không tìm thấy thông báo.')
      return noticeView(db, n)
    },
  ],
  [
    'POST',
    '/hospital/notices/:id/open',
    ({ db, params }) => {
      const { hospital } = myHospital(db)
      const n = db.notices.find((x) => x.id === params.id && x.hospitalId === hospital.id) ?? fail(404, 'Không tìm thấy thông báo.')
      if (n.status === 'SENT') {
        n.status = 'OPENED'
        n.openedAt = new Date().toISOString()
        audit(db, { category: 'HOSPITAL', action: 'Mở thông báo tiếp nhận', target: `#${n.incidentId} · ${hospital.name}`, result: 'SUCCESS' })
      }
    },
  ],
  [
    'POST',
    '/hospital/notices/:id/messages',
    ({ db, params, body }) => {
      const { user, hospital } = myHospital(db)
      const n = db.notices.find((x) => x.id === params.id && x.hospitalId === hospital.id) ?? fail(404, 'Không tìm thấy thông báo.')
      if (n.status === 'WITHDRAWN' || n.status === 'HANDED_OVER') fail(409, 'Thông báo đã kết thúc, không thể trao đổi thêm.')
      const text = String(body.text ?? '').trim()
      if (!text) fail(400, 'Nhập nội dung.')
      n.messages.push({ id: nextId(db, 'msg', 'm-'), at: new Date().toISOString(), from: 'HOSPITAL', author: `${user.name} · Khoa Cấp cứu`, text })
    },
  ],
  [
    'GET',
    '/hospital/status',
    ({ db }) => {
      const { hospital } = myHospital(db)
      const history = db.reports.filter((r) => r.hospitalId === hospital.id).sort((a, b) => b.at.localeCompare(a.at))
      return { hospital: hospitalView(db, hospital), latest: history[0] ?? null, history, facilities: db.facilities.filter((f) => f.hospitalId === hospital.id) }
    },
  ],
  [
    'POST',
    '/hospital/status',
    ({ db, body }) => {
      const { user, hospital } = myHospital(db)
      const prev = db.reports.filter((r) => r.hospitalId === hospital.id).sort((a, b) => b.at.localeCompare(a.at))[0]
      const load = body.load as HospitalLoad
      const available = body.available as Record<string, number>
      const facilities = db.facilities.filter((f) => f.hospitalId === hospital.id && f.state !== 'RETIRED')
      for (const f of facilities) {
        const v = available[f.id]
        if (v !== undefined && (v < 0 || v > f.total)) fail(400, `${f.name}: số còn trống phải từ 0 đến ${f.total}.`)
      }
      const changes: string[] = []
      if (!prev || prev.load !== load) changes.push(`${prev ? LOAD_LABEL[prev.load] : '—'} → ${LOAD_LABEL[load]}`)
      for (const f of facilities) if (prev && prev.available[f.id] !== available[f.id] && available[f.id] !== undefined) changes.push(`${f.short} ${prev.available[f.id] ?? '?'}/${f.total} → ${available[f.id]}/${f.total}`)
      db.reports.push({ id: nextId(db, 'report', 'rr-'), hospitalId: hospital.id, at: new Date().toISOString(), by: user.name, load, available, note: String(body.note ?? ''), change: changes.join(' · ') || 'Xác nhận không đổi' })
      audit(db, { category: 'HOSPITAL', action: 'Cập nhật tình trạng tiếp nhận', target: `${hospital.name} · ${changes.join(' · ') || 'không đổi'}`, result: 'SUCCESS' })
    },
  ],
  ['GET', '/hospital/facilities', ({ db }) => db.facilities.filter((f) => f.hospitalId === myHospital(db).hospital.id)],
  [
    'POST',
    '/hospital/facilities',
    ({ db, body }) => {
      const { user, hospital } = myHospital(db)
      const name = String(body.name ?? '').trim()
      if (!name) fail(400, 'Nhập tên hạng mục.')
      const f: Facility = { id: `${hospital.id}:${nextId(db, 'facility', 'f')}`, hospitalId: hospital.id, name, short: name.split(' ').slice(0, 2).join(' '), group: (body.group as Facility['group']) ?? 'EQUIPMENT', total: Number(body.total) || 1, forRecommendation: body.state === 'IN_USE', state: (body.state as Facility['state']) ?? 'IN_USE', specialties: (body.specialties as string[]) ?? [], updatedAt: new Date().toISOString(), updatedBy: user.name }
      db.facilities.push(f)
      audit(db, { category: 'HOSPITAL', action: 'Thêm hạng mục cơ sở', target: `${hospital.name} · ${name}`, result: 'SUCCESS' })
      return f
    },
  ],
  [
    'PATCH',
    '/hospital/facilities/:id',
    ({ db, params, body }) => {
      const { user, hospital } = myHospital(db)
      const f = db.facilities.find((x) => x.id === params.id && x.hospitalId === hospital.id) ?? fail(404, 'Không tìm thấy hạng mục.')
      if (body.total !== undefined && Number(body.total) < 1) fail(400, 'Tổng số phải lớn hơn 0.')
      Object.assign(f, {
        ...(body.name !== undefined && { name: String(body.name) }),
        ...(body.group !== undefined && { group: body.group }),
        ...(body.total !== undefined && { total: Number(body.total) }),
        ...(body.specialties !== undefined && { specialties: body.specialties }),
        ...(body.state !== undefined && { state: body.state, forRecommendation: body.state === 'IN_USE' }),
        updatedAt: new Date().toISOString(),
        updatedBy: user.name,
      })
      audit(db, { category: 'HOSPITAL', action: 'Sửa hạng mục cơ sở', target: `${hospital.name} · ${f.name}`, result: 'SUCCESS' })
      return f
    },
  ],
  ['GET', '/hospital/profile', ({ db }) => myHospital(db).hospital],
  [
    'PATCH',
    '/hospital/profile',
    ({ db, body }) => {
      const { user, hospital } = myHospital(db)
      if (Array.isArray(body.contacts)) hospital.contacts = body.contacts as typeof hospital.contacts
      hospital.hotline = hospital.contacts.find((c) => c.label === 'Đường dây cấp cứu')?.value ?? hospital.hotline
      hospital.updatedAt = new Date().toISOString()
      hospital.updatedBy = user.name
      audit(db, { category: 'HOSPITAL', action: 'Cập nhật liên hệ bệnh viện', target: hospital.name, result: 'SUCCESS' })
      return hospital
    },
  ],
]
