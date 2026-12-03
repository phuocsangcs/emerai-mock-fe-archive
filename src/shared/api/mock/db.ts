// In-browser mock database. It lives in localStorage so that several tabs (for example a
// dispatcher tab and a crew tab) share one state, as they would with a real backend.

import type { AuditRecord, DispatchOrder, SessionUser } from '../types'
import { makeRoute, positionOnRoute, routeProgress } from './geo'
import { DB_VERSION, seed, type Db } from './seed'

const KEY = 'emerai.mockdb'
const SESSION_KEY = 'emerai.session'

let cache: { raw: string; db: Db } | null = null

export function load(): Db {
  const raw = localStorage.getItem(KEY)
  if (raw && cache?.raw === raw) return cache.db
  let db: Db | null = null
  if (raw) {
    try {
      db = JSON.parse(raw) as Db
      if (db.version !== DB_VERSION) db = null
    } catch {
      db = null
    }
  }
  if (!db) db = seed()
  return db
}

export function save(db: Db) {
  const raw = JSON.stringify(db)
  localStorage.setItem(KEY, raw)
  cache = { raw, db }
}

export const dropCache = () => {
  cache = null
}

export function resetDb() {
  localStorage.removeItem(KEY)
  cache = null
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const fail = (status: number, message: string): never => {
  throw new ApiError(status, message)
}

/** Next id of a sequence, e.g. nextId(db, 'order', 'DO-') → "DO-2212". */
export function nextId(db: Db, seq: string, prefix: string) {
  const n = db.seq[seq] ?? 1
  db.seq[seq] = n + 1
  return prefix + n
}

// ---------- Session (per tab) ----------

export const sessionUserId = () => sessionStorage.getItem(SESSION_KEY)
export const setSessionUser = (id: string | null) => (id ? sessionStorage.setItem(SESSION_KEY, id) : sessionStorage.removeItem(SESSION_KEY))

export function me(db: Db) {
  const id = sessionUserId()
  const user = id ? db.accounts.find((a) => a.id === id) : undefined
  if (!user) fail(401, 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
  if (user!.status !== 'ACTIVE') fail(401, 'Tài khoản không còn hoạt động.')
  return user!
}

export function sessionUser(db: Db, id: string): SessionUser {
  const a = db.accounts.find((x) => x.id === id)!
  const unitName =
    a.unitType === 'HOSPITAL'
      ? (db.hospitals.find((h) => h.id === a.unitId)?.name ?? '')
      : a.unitType === 'STATION'
        ? `Trạm vệ tinh ${db.stations.find((s) => s.id === a.unitId)?.name.replace('Trạm ', '') ?? ''}`
        : a.role === 'ADMIN'
          ? 'Quản trị hệ thống'
          : 'Trung tâm điều phối'
  return { id: a.id, username: a.username, name: a.name, displayName: a.displayName, role: a.role, unitType: a.unitType, unitId: a.unitId, email: a.email, position: a.position, unitName, lastLoginAt: a.lastLoginAt }
}

export function audit(db: Db, rec: Omit<AuditRecord, 'id' | 'at' | 'ip' | 'actor' | 'actorId'> & { actor?: string; actorId?: string | null }) {
  const id = sessionUserId()
  const a = id ? db.accounts.find((x) => x.id === id) : undefined
  db.audit.unshift({
    id: nextId(db, 'audit', 'au-'),
    at: new Date().toISOString(),
    ip: a?.unitType === 'CENTER' ? '192.168.10.23' : '10.0.4.17',
    actor: rec.actor ?? a?.displayName ?? 'Hệ thống',
    actorId: rec.actorId ?? a?.id ?? null,
    category: rec.category,
    action: rec.action,
    target: rec.target,
    result: rec.result,
  })
}

// ---------- Simulation ----------

const ACTIVE: DispatchOrder['status'][] = ['SENT', 'EN_ROUTE', 'ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL']
export const isActiveOrder = (o: DispatchOrder) => ACTIVE.includes(o.status)

/** Moves every travelling unit to where it should be now. Returns true if a unit changed status. */
export function movePositions(db: Db, now = Date.now()) {
  let changed = false
  for (const u of db.units) {
    const o = u.currentOrderId ? db.orders.find((x) => x.id === u.currentOrderId) : undefined
    const route = o?.route && (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING') ? o.route : u.returnRoute
    if (!route) continue
    u.position = positionOnRoute(route, now)
    u.positionAt = new Date(now).toISOString()
    const done = routeProgress(route, now) >= 1
    if (route.purpose === 'STATION' && done) {
      const s = db.stations.find((x) => x.id === u.stationId)!
      u.status = 'AWAITING_CHECK'
      u.positionLabel = `Tại ${s.name}`
      u.returnRoute = null
      changed = true
    } else if (route.purpose === 'STATION') {
      u.positionLabel = `Về ${db.stations.find((x) => x.id === u.stationId)?.name}`
    } else if (route.purpose === 'HOSPITAL') {
      const h = db.hospitals.find((x) => o?.incidentId && db.patients.find((p) => p.unitId === u.id && p.incidentId === o.incidentId)?.hospitalId === x.id)
      u.positionLabel = done ? `Tại ${h?.name ?? 'bệnh viện'}` : `→ ${h?.name ?? 'bệnh viện'}`
    } else {
      u.positionLabel = done ? 'Tại hiện trường' : 'Đang đến hiện trường'
    }
  }
  return changed
}

/** Sends a unit back to its station after an order ends. */
export function sendHome(db: Db, unitId: string) {
  const u = db.units.find((x) => x.id === unitId)
  if (!u) return
  const s = db.stations.find((x) => x.id === u.stationId)!
  u.currentOrderId = null
  u.status = 'RETURNING'
  u.returnRoute = makeRoute(u.position, s.location, 'STATION')
}
