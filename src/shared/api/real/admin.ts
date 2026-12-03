// IT admin and station manager actions on the Spring Boot backend.

import type { AuditCategory, AuditRecord, ServiceHealth } from '../types'
import { fail } from '../mock/db'
import { be, tryGet } from './client'
import {
  BE_ROLE,
  SPECIALTY_LABEL,
  type AmbulanceView,
  type AuditRecordView,
  type HospitalView,
  type Page,
  type StationView,
  type SystemHealth,
  type UserView,
} from './dto'
import type { RealRoute } from './server'
import { invalidate, snapshot } from './snapshot'

const done = <T>(v: T) => {
  invalidate()
  return v
}
const notYet = (what: string) =>
  fail(501, `${what} chưa có ở backend (database v1.3). Sẽ bổ sung cùng các migration Flyway mới.`)

/** A temporary password that meets the backend policy (12+ characters, upper, lower, digit). */
const tempPassword = () => `Emerai@${Math.floor(100000 + Math.random() * 900000)}x`

const ACTION_TEXT: Record<string, [AuditCategory, string]> = {
  LOGIN_SUCCEEDED: ['AUTH', 'Đăng nhập'],
  LOGIN_FAILED: ['AUTH', 'Đăng nhập sai'],
  ACCOUNT_LOCKED: ['AUTH', 'Khoá tài khoản'],
  LOGOUT: ['AUTH', 'Đăng xuất'],
  REFRESH_TOKEN_REUSED: ['AUTH', 'Dùng lại phiên đã thay'],
  PASSWORD_CHANGED: ['AUTH', 'Đổi mật khẩu'],
  USER_CREATED: ['ACCOUNT', 'Tạo tài khoản'],
  USER_UPDATED: ['ACCOUNT', 'Cập nhật tài khoản'],
  USER_ACTIVATED: ['ACCOUNT', 'Kích hoạt tài khoản'],
  USER_DEACTIVATED: ['ACCOUNT', 'Vô hiệu hoá tài khoản'],
  USER_UNLOCKED: ['ACCOUNT', 'Mở khoá tài khoản'],
  PASSWORD_RESET: ['ACCOUNT', 'Đặt lại mật khẩu'],
  STATION_REGISTERED: ['RESOURCE', 'Đăng ký trạm'],
  STATION_UPDATED: ['RESOURCE', 'Cập nhật trạm'],
  HOSPITAL_REGISTERED: ['HOSPITAL', 'Đăng ký bệnh viện'],
  HOSPITAL_UPDATED: ['HOSPITAL', 'Cập nhật bệnh viện'],
  CASE_CREATED: ['CASE', 'Tạo ca'],
  PRIORITY_OVERRIDDEN: ['CASE', 'Hạ mức ưu tiên'],
  AI_SUGGESTION_DECIDED: ['CASE', 'Duyệt gợi ý AI'],
  ORDER_ISSUED: ['DISPATCH', 'Điều xe'],
  ORDER_REPLACED: ['DISPATCH', 'Thay xe'],
  CASE_CLOSED: ['CASE', 'Đóng ca'],
  CASE_CANCELLED: ['CASE', 'Huỷ ca'],
  ENCOUNTER_SIGNED: ['PATIENT', 'Ký hồ sơ bệnh nhân'],
  RECEIVING_REQUEST_SENT: ['HOSPITAL', 'Gửi thông báo tiếp nhận'],
  HANDOVER_COMPLETED: ['PATIENT', 'Ký nhận bàn giao'],
}

function auditRow(r: AuditRecordView): AuditRecord {
  const [category, action] =
    ACTION_TEXT[r.action] ?? (['ACCOUNT', r.action] as [AuditCategory, string])
  return {
    id: r.eventId,
    at: r.occurredAt,
    actor: r.actorName ?? 'Hệ thống',
    actorId: r.actorId,
    category,
    action,
    target: [r.targetType, r.detail ?? r.targetId].filter(Boolean).join(' · '),
    ip: r.clientIp ?? '',
    result: r.outcome === 'SUCCESS' ? 'SUCCESS' : r.action === 'ACCOUNT_LOCKED' ? 'WARN' : 'FAIL',
  }
}

async function stationRequest(id: string | null, body: Record<string, unknown>) {
  const cur = id ? await be.get<StationView>(`/stations/${id}`) : null
  const o = cur?.organization
  const loc = body.location as { lat: number; lng: number } | undefined
  const phones = Array.isArray(body.contacts)
    ? (body.contacts as { value: string }[]).map((c) => c.value).filter(Boolean)
    : body.phone
      ? [String(body.phone)]
      : (o?.contactPhones ?? [])
  return {
    organization: {
      name: String(body.name ?? o?.name ?? ''),
      address: String(body.address ?? o?.address ?? ''),
      latitude: loc?.lat ?? o?.location?.latitude ?? null,
      longitude: loc?.lng ?? o?.location?.longitude ?? null,
      integrationMode: o?.integrationMode ?? 'WEB_APP',
      contactPhones: phones,
    },
    serviceArea: String(body.coverage ?? cur?.serviceArea ?? ''),
    operationalStatus:
      body.status === 'SUSPENDED'
        ? 'SUSPENDED'
        : body.status === 'ACTIVE'
          ? 'ACTIVE'
          : (cur?.operationalStatus ?? 'ACTIVE'),
  }
}

const SPECIALTY_CODE = Object.fromEntries(Object.entries(SPECIALTY_LABEL).map(([k, v]) => [v, k]))

async function hospitalRequest(id: string | null, body: Record<string, unknown>) {
  const cur = id ? await be.get<HospitalView>(`/hospitals/${id}`) : null
  const o = cur?.organization
  const loc = body.location as { lat: number; lng: number } | undefined
  const labels =
    (body.specialties as string[] | undefined) ?? (body.capabilities as string[] | undefined)
  return {
    organization: {
      name: String(body.name ?? o?.name ?? ''),
      address: String(body.address ?? o?.address ?? ''),
      latitude: loc?.lat ?? o?.location?.latitude ?? null,
      longitude: loc?.lng ?? o?.location?.longitude ?? null,
      integrationMode: o?.integrationMode ?? 'WEB_APP',
      contactPhones: body.hotline
        ? [String(body.hotline), ...(o?.contactPhones.slice(1) ?? [])]
        : (o?.contactPhones ?? []),
    },
    notificationChannel: cur?.notificationChannel ?? 'WEB_APP',
    webhookUrl: cur?.webhookUrl ?? null,
    specialties: labels
      ? [...new Set(labels.map((l) => SPECIALTY_CODE[l]).filter(Boolean))]
      : (cur?.specialties ?? ['EMERGENCY']),
  }
}

export const adminRoutes: RealRoute[] = [
  [
    'POST',
    '/admin/users',
    async ({ body, viaMock }) => {
      const s = await snapshot()
      const role = BE_ROLE[body.role as keyof typeof BE_ROLE] ?? fail(400, 'Chọn vai trò.')
      const password = tempPassword()
      const center = role === 'DISPATCHER' || role === 'IT_ADMIN'
      const u = await be.post<UserView>('/admin/users', {
        username: String(body.username ?? '')
          .trim()
          .toLowerCase(),
        fullName: String(body.name ?? '').trim(),
        email: String(body.email ?? '') || null,
        phoneNumber: String(body.phone ?? '').replace(/\D/g, '') || null,
        staffCode: null,
        role,
        orgId: center ? s.raw.me.orgId : String(body.unitId ?? ''),
        dutyEligible: ['DISPATCHER', 'DOCTOR', 'NURSE', 'DRIVER'].includes(role),
        department: null,
        position: String(body.position ?? '') || null,
        temporaryPassword: password,
      })
      invalidate()
      return {
        ...((await viaMock('GET', `/admin/users/${u.userId}`)) as object),
        tempPassword: password,
      }
    },
  ],
  [
    'PATCH',
    '/admin/users/:id',
    async ({ params, body, viaMock }) => {
      const cur = await be.get<UserView>(`/admin/users/${params.id}`)
      if (
        (body.role && BE_ROLE[body.role as keyof typeof BE_ROLE] !== cur.role) ||
        ('unitId' in body && body.unitId !== cur.orgId)
      )
        notYet('Đổi vai trò hoặc đơn vị của tài khoản')
      await be.put(`/admin/users/${params.id}`, {
        fullName: cur.fullName,
        email: cur.email,
        phoneNumber:
          body.phone !== undefined
            ? String(body.phone).replace(/\D/g, '') || null
            : cur.phoneNumber,
        staffCode: cur.staffCode,
        dutyEligible: cur.dutyEligible,
        department: cur.department,
        position: body.position !== undefined ? String(body.position) || null : cur.position,
      })
      invalidate()
      return viaMock('GET', `/admin/users/${params.id}`)
    },
  ],
  ...(
    [
      ['unlock', 'unlock'],
      ['disable', 'deactivation'],
      ['enable', 'activation'],
    ] as const
  ).map(([action, path]): RealRoute => [
    'POST',
    `/admin/users/:id/${action}`,
    async ({ params, viaMock }) => {
      await be.post(`/admin/users/${params.id}/${path}`)
      invalidate()
      return viaMock('GET', `/admin/users/${params.id}`)
    },
  ]),
  [
    'POST',
    '/admin/users/:id/lock',
    async () => notYet('Khoá tài khoản thủ công (backend chỉ có vô hiệu hoá)'),
  ],
  [
    'POST',
    '/admin/users/:id/reset-password',
    async ({ params, body }) => {
      if (!body.verifiedBy) fail(400, 'Chọn cách đã xác minh danh tính.')
      const password = tempPassword()
      await be.post(`/admin/users/${params.id}/password-reset`, { temporaryPassword: password })
      return done({ tempPassword: password, expiresInHours: 24 })
    },
  ],
  [
    'GET',
    '/admin/audit',
    async ({ query }) => {
      const page = await be.get<Page<AuditRecordView>>('/admin/audit-logs?size=200')
      const cat = query.get('category')
      const q = (query.get('q') ?? '').toLowerCase()
      const result = query.get('result')
      const rows = page.items
        .map(auditRow)
        .filter(
          (r) =>
            (!cat || r.category === cat) &&
            (!result || r.result === result) &&
            (!q || [r.actor, r.action, r.target].some((x) => x.toLowerCase().includes(q))),
        )
      return { total: page.totalItems, rows }
    },
  ],
  [
    'GET',
    '/admin/health',
    async () => {
      const [h, s] = await Promise.all([be.get<SystemHealth>('/admin/health'), snapshot()])
      const services: ServiceHealth[] = h.components.map((c) => ({
        name: c.name,
        p95: `${c.latencyMs} ms`,
        status: c.status === 'UP' ? 'UP' : 'DOWN',
        series: Array.from({ length: 24 }, () => c.latencyMs),
      }))
      const latest = s.db.reports.reduce<string | null>((a, r) => (!a || r.at > a ? r.at : a), null)
      return {
        services,
        sources: [
          {
            name: 'Tình trạng bệnh viện',
            detail: latest
              ? `${s.db.hospitals.length} bệnh viện · báo gần nhất ${new Date(latest).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
              : 'Chưa có báo cáo',
            status: latest ? 'UP' : 'DEGRADED',
          },
          { name: 'Vị trí xe (GPS)', detail: 'Chưa nối nguồn GPS', status: 'DEGRADED' },
        ],
        events: [
          {
            at: h.checkedAt,
            text: `Kiểm tra ${h.components.length} thành phần backend`,
            level: 'INFO',
          },
        ],
      }
    },
  ],
  [
    'POST',
    '/admin/stations',
    async ({ body }) =>
      done(
        await be
          .post<StationView>('/stations', await stationRequest(null, body))
          .then((x) => ({ id: x.stationId })),
      ),
  ],
  [
    'PATCH',
    '/admin/stations/:id',
    async ({ params, body }) =>
      done(
        await be
          .put<StationView>(`/stations/${params.id}`, await stationRequest(params.id, body))
          .then((x) => ({ id: x.stationId })),
      ),
  ],
  [
    'POST',
    '/admin/hospitals',
    async ({ body }) =>
      done(
        await be
          .post<HospitalView>('/hospitals', await hospitalRequest(null, body))
          .then((x) => ({ id: x.hospitalId })),
      ),
  ],
  [
    'PATCH',
    '/admin/hospitals/:id',
    async ({ params, body }) =>
      done(
        await be
          .put<HospitalView>(`/hospitals/${params.id}`, await hospitalRequest(params.id, body))
          .then((x) => ({ id: x.hospitalId })),
      ),
  ],
  [
    'GET',
    '/notifications',
    async ({ passthrough }) => {
      const list = (await passthrough()) as {
        id: string
        text: string
        at: string
        link: string
        tone: string
      }[]
      if ((await snapshot()).raw.me.role !== 'IT_ADMIN') return list
      // The mock always shows a sample health warning; here it comes from the backend health check.
      const h = await tryGet<SystemHealth | null>('/admin/health', null)
      const down = (h?.components ?? [])
        .filter((c) => c.status !== 'UP')
        .map((c) => ({
          id: `health:${c.name}`,
          text: `${c.name} không phản hồi`,
          at: h!.checkedAt,
          link: '/admin/health',
          tone: 'warning',
        }))
      return [...list.filter((n) => n.id !== 'health'), ...down]
    },
  ],
  ['PUT', '/admin/center-shifts', async () => notYet('Xếp lịch trực của trung tâm theo ca 8 giờ')],
  ['POST', '/admin/center-shifts/copy-previous', async () => notYet('Chép lịch trực tuần trước')],
]

// ---------- Station manager ----------

async function myStation() {
  const s = await snapshot(0)
  return { s, stationId: s.raw.me.orgId ?? fail(403, 'Tài khoản không thuộc trạm nào.') }
}

export const stationRoutes: RealRoute[] = [
  [
    'POST',
    '/station/ambulances',
    async ({ body }) => {
      const { s, stationId } = await myStation()
      const st = s.db.stations.find((x) => x.id === stationId)
      const a = await be.post<AmbulanceView>(`/stations/${stationId}/ambulances`, {
        plateNumber: String(body.plate ?? '').trim(),
        vehicleType: body.type === 'BLS' ? 'BASIC' : 'ADVANCED',
        vehicleStatus: 'IN_SERVICE',
        latitude: st?.location.lat ?? null,
        longitude: st?.location.lng ?? null,
        equipment: [],
      })
      return done({ id: a.ambulanceId })
    },
  ],
  [
    'PATCH',
    '/station/ambulances/:id',
    async ({ params, body }) => {
      const a = await be.get<AmbulanceView>(`/ambulances/${params.id}`)
      const status =
        body.readiness === 'READY'
          ? 'IN_SERVICE'
          : body.readiness === 'MAINTENANCE'
            ? 'MAINTENANCE'
            : body.readiness === 'BROKEN'
              ? 'OUT_OF_SERVICE'
              : a.vehicleStatus
      await be.put(`/ambulances/${params.id}`, {
        plateNumber: a.plateNumber,
        vehicleType: body.type ? (body.type === 'BLS' ? 'BASIC' : 'ADVANCED') : a.vehicleType,
        vehicleStatus: status,
        latitude: a.location?.latitude ?? null,
        longitude: a.location?.longitude ?? null,
        equipment: a.equipment,
      })
      return done({ id: params.id })
    },
  ],
  [
    'POST',
    '/station/units/:id/ready',
    async ({ params }) => done(await be.post(`/units/${params.id}/ready`)),
  ],
  [
    'DELETE',
    '/station/units/:id',
    async ({ params }) =>
      done(await be.post(`/units/${params.id}/stand-down`, { incident: false })),
  ],
  [
    'POST',
    '/station/replacements/:id/resolve',
    async ({ params, body }) =>
      done(
        await be.post(
          `/cancellations/${params.id}/resolution`,
          body.unitId
            ? { resolution: 'REASSIGNED', replacementUnitId: body.unitId }
            : { resolution: 'CANCELLED_NO_REPLACEMENT', replacementUnitId: null },
        ),
      ),
  ],
  [
    'PATCH',
    '/station/profile',
    async ({ body }) =>
      done(
        await myStation().then(async ({ stationId }) =>
          be.put(`/stations/${stationId}`, await stationRequest(stationId, body)),
        ),
      ),
  ],
  [
    'POST',
    '/station/units',
    async () => notYet('Ghép xe với kíp cố định (backend xếp kíp theo từng ca)'),
  ],
  ['POST', '/station/crews', async () => notYet('Kíp cố định của trạm')],
  ['PUT', '/station/crews/:id', async () => notYet('Kíp cố định của trạm')],
  ['PATCH', '/station/personnel/:id', async () => notYet('Chứng chỉ và trạng thái nhân sự')],
  ['PUT', '/station/shifts', async () => notYet('Xếp lịch xe theo ca 8 giờ')],
  ['POST', '/station/shifts/copy-previous', async () => notYet('Chép lịch tuần trước')],
]
