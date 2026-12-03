import type { Account, Hospital, Role, ShiftSlot, Station } from '../../types'
import type { ServiceHealth } from '../../types'
import type { AccountDetail, AccountView, CenterShiftItem, ShiftWeek, StationDetail } from '../../views'
import { audit, fail, me, nextId } from '../db'
import { DEMO_PASSWORD, type Db } from '../seed'
import type { RouteDef } from '../server'
import { hospitalView } from '../views'
import { stationViews } from './dispatch'
import { ambulanceView, weekDays } from './station'
import { initials } from '../../../lib/format'
import { addDays, vnDate } from '../../../lib/time'

function admin(db: Db) {
  const u = me(db)
  if (u.role !== 'ADMIN') fail(403, 'Chỉ Quản trị viên CNTT dùng chức năng này.')
  return u
}

const unitName = (db: Db, a: Pick<Account, 'unitType' | 'unitId' | 'role'>) =>
  a.unitType === 'HOSPITAL' ? (db.hospitals.find((h) => h.id === a.unitId)?.name ?? '') : a.unitType === 'STATION' ? (db.stations.find((s) => s.id === a.unitId)?.name ?? '') : a.role === 'ADMIN' ? 'Quản trị hệ thống' : 'Trung tâm điều phối'

const view = (db: Db, a: Account & { password?: string }): AccountView => {
  const { password: _p, ...rest } = a
  return { ...rest, unitName: unitName(db, a) }
}

const account = (db: Db, id: string) => db.accounts.find((a) => a.id === id) ?? fail(404, 'Không tìm thấy tài khoản.')

function centerWeek(db: Db, start: string | null): ShiftWeek<CenterShiftItem> {
  const days = weekDays(start)
  const item = (userId: string, duty: CenterShiftItem['duty']): CenterShiftItem => {
    const a = db.accounts.find((x) => x.id === userId)
    return { id: userId, name: a?.name ?? userId, initials: initials(a?.name ?? '?'), duty }
  }
  const cells = days.flatMap((date) =>
    ([1, 2, 3] as ShiftSlot[]).map((slot) => {
      const s = db.centerShifts.find((x) => x.date === date && x.slot === slot)
      const items = (s?.members ?? []).map((m) => item(m.userId, m.duty))
      const warnings: string[] = []
      if (!items.some((i) => i.duty === 'LEAD')) warnings.push('Thiếu trưởng ca')
      if (items.length < 4) warnings.push(`Thiếu ${4 - items.length}`)
      if (slot === 3) {
        const s2 = db.centerShifts.find((x) => x.date === date && x.slot === 2)
        const both = items.filter((i) => s2?.members.some((m) => m.userId === i.id))
        if (both.length) warnings.push(`Trùng ca: ${both.map((b) => b.name).join(', ')} trực 16 giờ liên tiếp (vượt 12 giờ/ngày)`)
      }
      return { date, slot, items, warnings }
    }),
  )
  return { start: days[0], days, cells, options: db.accounts.filter((a) => a.role === 'DISPATCHER' && a.status === 'ACTIVE').map((a) => item(a.id, a.position === 'Trưởng ca' ? 'LEAD' : 'MAIN')) }
}

const HEALTH: [string, number, string][] = [
  ['Backend (Spring Modulith)', 186, 'ms'],
  ['Realtime (STOMP/WebSocket)', 42, 'ms'],
  ['Routing (pgRouting)', 640, 'ms'],
  ['Geocoding (Nominatim/Photon)', 310, 'ms'],
  ['AI Intake (Whisper ASR)', 4.1, 's'],
  ['AI Triage (LLM · vLLM)', 9.6, 's'],
  ['Web Push (VAPID)', 1.2, 's'],
  ['PostgreSQL + PostGIS', 8, 'ms'],
]

export const adminRoutes: RouteDef[] = [
  [
    'GET',
    '/admin/users',
    ({ db, query }) => {
      admin(db)
      const q = (query.get('q') ?? '').toLowerCase()
      const role = query.get('role')
      return db.accounts
        .filter((a) => (!role || a.role === role) && (!q || [a.name, a.username, a.email].some((s) => s.toLowerCase().includes(q))))
        .map((a) => view(db, a))
    },
  ],
  [
    'GET',
    '/admin/users/:id',
    ({ db, params }) => {
      admin(db)
      const a = account(db, params.id)
      const today = vnDate()
      const mine = db.centerShifts.filter((s) => s.date >= today && s.members.some((m) => m.userId === a.id)).slice(0, 5)
      const detail: AccountDetail = {
        ...view(db, a),
        sessions: db.sessions.filter((s) => s.userId === a.id).map((s) => ({ device: `${s.device} · ${s.ip}`, startedAt: s.startedAt, active: s.active })),
        recent: db.audit.filter((r) => r.actorId === a.id).slice(0, 6).map((r) => ({ at: r.at, action: r.action, target: r.target })),
        shiftSummary: mine.length ? [...new Set(mine.map((s) => `Ca ${s.slot}`))].join(', ') + ` · ${mine.length} ca sắp tới` : a.unitType === 'STATION' ? 'Theo lịch đơn vị của trạm' : '—',
        updatedBy: `Đặng Hải Nam · ${new Date(a.createdAt).toLocaleDateString('vi-VN')}`,
      }
      return detail
    },
  ],
  [
    'POST',
    '/admin/users',
    ({ db, body }) => {
      admin(db)
      const username = String(body.username ?? '').trim().toLowerCase()
      if (!/^[a-z0-9.]{4,}$/.test(username)) fail(400, 'Tên đăng nhập chỉ gồm chữ thường, số, dấu chấm (≥ 4 ký tự).')
      if (db.accounts.some((a) => a.username === username)) fail(409, 'Tên đăng nhập đã tồn tại.')
      const role = body.role as Role
      const name = String(body.name ?? '').trim()
      if (!name) fail(400, 'Nhập họ tên.')
      const unitType: Account['unitType'] = role === 'HOSPITAL' ? 'HOSPITAL' : ['DISPATCHER', 'ADMIN'].includes(role) ? 'CENTER' : 'STATION'
      if (unitType !== 'CENTER' && !body.unitId) fail(400, 'Chọn đơn vị.')
      const prefix = role === 'DOCTOR' ? 'BS. ' : role === 'NURSE' ? 'ĐD. ' : role === 'DRIVER' ? 'LX. ' : ''
      const a: Account & { password: string } = { id: nextId(db, 'account', 'u-n'), username, name, displayName: prefix + name, role, unitType, unitId: unitType === 'CENTER' ? null : String(body.unitId), email: String(body.email || `${username.split('.').pop()}@emerai.vn`), phone: String(body.phone ?? ''), status: 'ACTIVE', failedAttempts: 0, lastLoginAt: null, createdAt: new Date().toISOString(), createdBy: me(db).name, position: String(body.position ?? ''), certificate: null, licenseNo: null, personnelStatus: unitType === 'STATION' ? 'INCOMPLETE' : 'OFF_SHIFT', leaveUntil: null, mustChangePassword: true, password: DEMO_PASSWORD }
      db.accounts.push(a)
      audit(db, { category: 'ACCOUNT', action: 'Tạo tài khoản', target: `${username} · ${role}`, result: 'SUCCESS' })
      return { ...view(db, a), tempPassword: DEMO_PASSWORD }
    },
  ],
  [
    'PATCH',
    '/admin/users/:id',
    ({ db, params, body }) => {
      admin(db)
      const a = account(db, params.id)
      const before = `${a.role} · ${unitName(db, a)}`
      if (body.role) a.role = body.role as Role
      if ('unitId' in body) a.unitId = (body.unitId as string) || null
      if (body.position !== undefined) a.position = String(body.position)
      if (body.certificate !== undefined) a.certificate = body.certificate as Account['certificate']
      if (body.phone !== undefined) a.phone = String(body.phone)
      a.unitType = a.role === 'HOSPITAL' ? 'HOSPITAL' : ['DISPATCHER', 'ADMIN'].includes(a.role) ? 'CENTER' : 'STATION'
      audit(db, { category: 'ACCOUNT', action: body.role || 'unitId' in body ? 'Đổi quyền' : 'Cập nhật hồ sơ', target: `${a.username}${body.role || 'unitId' in body ? ` · ${before} → ${a.role} · ${unitName(db, a)}` : ''}`, result: 'SUCCESS' })
      return view(db, a)
    },
  ],
  ...(
    [
      ['unlock', 'Mở khoá tài khoản', (a: Account) => ((a.status = 'ACTIVE'), (a.failedAttempts = 0))],
      ['lock', 'Khoá tài khoản', (a: Account) => (a.status = 'LOCKED')],
      ['disable', 'Vô hiệu hoá tài khoản', (a: Account) => (a.status = 'DISABLED')],
      ['enable', 'Kích hoạt lại tài khoản', (a: Account) => ((a.status = 'ACTIVE'), (a.failedAttempts = 0))],
    ] as const
  ).map(
    ([action, label, apply]): RouteDef => [
      'POST',
      `/admin/users/:id/${action}`,
      ({ db, params }) => {
        const self = admin(db)
        const a = account(db, params.id)
        if (a.id === self.id && action !== 'unlock') fail(409, 'Không thể khoá hoặc vô hiệu hoá chính tài khoản của bạn.')
        if (action === 'disable' && a.role === 'ADMIN' && db.accounts.filter((x) => x.role === 'ADMIN' && x.status === 'ACTIVE').length <= 1) fail(409, 'Phải luôn còn ít nhất một quản trị viên hoạt động.')
        apply(a)
        if (action !== 'unlock' && action !== 'enable') db.sessions.filter((s) => s.userId === a.id).forEach((s) => (s.active = false))
        audit(db, { category: 'ACCOUNT', action: label, target: a.username, result: 'SUCCESS' })
        return view(db, a)
      },
    ],
  ),
  [
    'POST',
    '/admin/users/:id/reset-password',
    ({ db, params, body }) => {
      admin(db)
      const a = account(db, params.id)
      if (!body.verifiedBy) fail(400, 'Chọn cách đã xác minh danh tính.')
      a.password = DEMO_PASSWORD
      a.mustChangePassword = true
      a.failedAttempts = 0
      if (a.status === 'LOCKED') a.status = 'ACTIVE'
      db.sessions.filter((s) => s.userId === a.id).forEach((s) => (s.active = false))
      audit(db, { category: 'ACCOUNT', action: 'Đặt lại mật khẩu', target: `${a.username} · xác minh: ${String(body.verifiedBy)}`, result: 'SUCCESS' })
      return { tempPassword: DEMO_PASSWORD, expiresInHours: 24 }
    },
  ],
  ['GET', '/admin/center-staff', ({ db }) => (admin(db), db.accounts.filter((a) => a.role === 'DISPATCHER').map((a) => view(db, a)))],
  ['GET', '/admin/center-shifts', ({ db, query }) => (admin(db), centerWeek(db, query.get('start')))],
  [
    'PUT',
    '/admin/center-shifts',
    ({ db, body }) => {
      admin(db)
      const date = String(body.date)
      const slot = Number(body.slot) as ShiftSlot
      const members = (body.members as { userId: string; duty: 'LEAD' | 'MAIN' | 'SUB' }[]) ?? []
      let s = db.centerShifts.find((x) => x.date === date && x.slot === slot)
      if (!s) db.centerShifts.push((s = { id: `cs-${date}-${slot}`, date, slot, desk: 'Bàn ĐP 3', members: [] }))
      s.members = members
      audit(db, { category: 'RESOURCE', action: 'Lập ca trực trung tâm', target: `${date} ca ${slot} · ${members.length} người`, result: 'SUCCESS' })
    },
  ],
  [
    'POST',
    '/admin/center-shifts/copy-previous',
    ({ db, body }) => {
      admin(db)
      for (const date of weekDays(String(body.start ?? ''))) {
        const p = addDays(date, -7)
        for (const slot of [1, 2, 3] as ShiftSlot[]) {
          const src = db.centerShifts.find((x) => x.date === p && x.slot === slot)
          let s = db.centerShifts.find((x) => x.date === date && x.slot === slot)
          if (!s) db.centerShifts.push((s = { id: `cs-${date}-${slot}`, date, slot, desk: 'Bàn ĐP 3', members: [] }))
          s.members = src ? src.members.map((m) => ({ ...m })) : []
        }
      }
      audit(db, { category: 'RESOURCE', action: 'Sao chép ca trực tuần trước', target: 'Trung tâm điều phối', result: 'SUCCESS' })
    },
  ],
  ['GET', '/admin/stations', ({ db }) => (admin(db), stationViews(db))],
  [
    'GET',
    '/admin/stations/:id',
    ({ db, params }) => {
      admin(db)
      const s = stationViews(db).find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy trạm.')
      const detail: StationDetail = {
        ...s,
        fleet: db.ambulances.filter((a) => a.stationId === s.id).map((a) => ambulanceView(db, a)),
        accounts: db.accounts.filter((a) => a.unitId === s.id).map(({ id, name, position, status, failedAttempts }) => ({ id, name, position, status, failedAttempts })),
      }
      return detail
    },
  ],
  [
    'POST',
    '/admin/stations',
    ({ db, body }) => {
      admin(db)
      const name = String(body.name ?? '').trim()
      if (!name) fail(400, 'Nhập tên trạm.')
      const s: Station = { id: nextId(db, 'station', 'st-n'), code: String(body.code || 'ST-' + name.replace(/\W/g, '').slice(-3).toUpperCase()), name, address: String(body.address ?? ''), location: (body.location as Station['location']) ?? { lat: 10.7769, lng: 106.7009 }, phone: String(body.phone ?? ''), coverage: String(body.coverage ?? ''), coverageRadiusKm: 4, openedAt: vnDate(), status: 'ACTIVE', leadDoctor: '', updatedAt: new Date().toISOString(), updatedBy: me(db).name, contacts: [{ label: 'Điện thoại trực', value: String(body.phone ?? '') }] }
      db.stations.push(s)
      audit(db, { category: 'RESOURCE', action: 'Thêm trạm', target: name, result: 'SUCCESS' })
      return s
    },
  ],
  [
    'PATCH',
    '/admin/stations/:id',
    ({ db, params, body }) => {
      admin(db)
      const s = db.stations.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy trạm.')
      for (const k of ['name', 'address', 'phone', 'coverage', 'leadDoctor'] as const) if (body[k] !== undefined) s[k] = String(body[k])
      if (body.location) s.location = body.location as Station['location']
      s.updatedAt = new Date().toISOString()
      s.updatedBy = me(db).name
      audit(db, { category: 'RESOURCE', action: 'Sửa thông tin trạm', target: s.name, result: 'SUCCESS' })
      return s
    },
  ],
  [
    'GET',
    '/admin/hospitals',
    ({ db }) => (admin(db), db.hospitals.map((h) => ({ ...hospitalView(db, h), accountCount: db.accounts.filter((a) => a.unitId === h.id).length }))),
  ],
  [
    'GET',
    '/admin/hospitals/:id',
    ({ db, params }) => {
      admin(db)
      const h = db.hospitals.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy bệnh viện.')
      return { ...hospitalView(db, h), accounts: db.accounts.filter((a) => a.unitId === h.id).map(({ id, name, position, status }) => ({ id, name, position, status })), reports: db.reports.filter((r) => r.hospitalId === h.id).sort((a, b) => b.at.localeCompare(a.at)), distanceKm: 0 }
    },
  ],
  [
    'POST',
    '/admin/hospitals',
    ({ db, body }) => {
      admin(db)
      const name = String(body.name ?? '').trim()
      if (!name) fail(400, 'Nhập tên bệnh viện.')
      const id = nextId(db, 'hospital', 'h-n')
      const h: Hospital = { id, code: 'BV-' + id.slice(-3).toUpperCase(), name, address: String(body.address ?? ''), district: String(body.district ?? ''), location: (body.location as Hospital['location']) ?? { lat: 10.7769, lng: 106.7009 }, rank: String(body.rank ?? 'Hạng II'), gate: 'cổng Cấp cứu', hotline: String(body.hotline ?? ''), contactName: '', specialties: (body.specialties as string[]) ?? [], capabilities: (body.specialties as string[]) ?? [], updateChannel: 'WEB', apiTokenDays: null, activation: 'PENDING', contacts: [{ label: 'Đường dây cấp cứu', value: String(body.hotline ?? '') }], updatedAt: new Date().toISOString(), updatedBy: me(db).name }
      db.hospitals.push(h)
      audit(db, { category: 'HOSPITAL', action: 'Thêm bệnh viện', target: name, result: 'SUCCESS' })
      return h
    },
  ],
  [
    'PATCH',
    '/admin/hospitals/:id',
    ({ db, params, body }) => {
      admin(db)
      const h = db.hospitals.find((x) => x.id === params.id) ?? fail(404, 'Không tìm thấy bệnh viện.')
      for (const k of ['name', 'address', 'rank', 'hotline', 'contactName', 'district'] as const) if (body[k] !== undefined) h[k] = String(body[k])
      if (body.specialties) h.specialties = body.specialties as string[]
      if (body.capabilities) h.capabilities = body.capabilities as string[]
      if (body.activation) h.activation = body.activation as Hospital['activation']
      if (body.issueToken) ((h.updateChannel = 'API'), (h.apiTokenDays = 90))
      h.updatedAt = new Date().toISOString()
      h.updatedBy = me(db).name
      audit(db, { category: 'HOSPITAL', action: body.issueToken ? 'Cấp token API bệnh viện' : 'Sửa thông tin bệnh viện', target: h.name, result: 'SUCCESS' })
      return h
    },
  ],
  [
    'GET',
    '/admin/audit',
    ({ db, query }) => {
      admin(db)
      const cat = query.get('category')
      const q = (query.get('q') ?? '').toLowerCase()
      const result = query.get('result')
      const rows = db.audit.filter((r) => (!cat || r.category === cat) && (!result || r.result === result) && (!q || [r.actor, r.action, r.target].some((s) => s.toLowerCase().includes(q))))
      return { total: rows.length, rows: rows.slice(0, 200) }
    },
  ],
  [
    'GET',
    '/admin/health',
    ({ db }) => {
      admin(db)
      const t = Date.now() / 10_000
      const services: ServiceHealth[] = HEALTH.map(([name, p95, unit], i) => {
        const series = Array.from({ length: 24 }, (_, k) => Math.max(0.1, p95 * (0.75 + 0.35 * Math.abs(Math.sin(k * 0.7 + i + t * 0.05)))))
        const status = name.startsWith('AI Triage') ? 'DEGRADED' : 'UP'
        return { name, p95: `${unit === 's' ? p95.toLocaleString('vi-VN') : Math.round(p95)} ${unit}`, status, series }
      })
      const gpsAge = Math.min(...db.units.map((u) => (Date.now() - Date.parse(u.positionAt)) / 1000))
      const latestReport = db.reports.reduce((a, b) => (a.at > b.at ? a : b))
      return {
        services,
        sources: [
          { name: 'Vị trí xe (GPS)', detail: `${db.units.length} xe · cập nhật ${Math.max(1, Math.round(gpsAge))} giây trước`, status: 'UP' },
          { name: 'Tình trạng bệnh viện', detail: `${db.hospitals.filter((h) => h.activation === 'ACTIVE' && !hospitalView(db, h).stale).length}/${db.hospitals.filter((h) => h.activation === 'ACTIVE').length} bệnh viện báo trong 15 phút · gần nhất ${new Date(latestReport.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`, status: db.hospitals.some((h) => h.activation === 'ACTIVE' && hospitalView(db, h).stale) ? 'DEGRADED' : 'UP' },
          { name: 'Dữ liệu giao thông', detail: 'cập nhật 40 giây trước', status: 'UP' },
          { name: 'Bản đồ PMTiles (OSM)', detail: 'bản 2026-10-28', status: 'UP' },
        ],
        events: [
          { at: new Date(Date.now() - 4 * 60_000).toISOString(), text: 'AI Triage p95 vượt 9 s trong 5 phút', level: 'WARN' },
          { at: new Date(Date.now() - 30 * 60_000).toISOString(), text: 'Xe 51B-019.40 mất tín hiệu GPS 48 s', level: 'WARN' },
          { at: new Date(Date.now() - 3 * 3_600_000).toISOString(), text: 'Web Push: 3 thông báo gửi lại thành công', level: 'INFO' },
          { at: new Date(Date.now() - 6 * 3_600_000).toISOString(), text: 'Sao lưu CSDL hằng ngày hoàn tất', level: 'INFO' },
        ],
      }
    },
  ],
]
