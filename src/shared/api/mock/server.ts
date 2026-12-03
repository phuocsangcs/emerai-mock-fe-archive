// Mock HTTP server: matches "METHOD /path" against the route tables of each module.

import { ApiError, dropCache, load, save } from './db'
import type { Db } from './seed'
import { simulate } from './sim'
import { adminRoutes } from './handlers/admin'
import { authRoutes } from './handlers/auth'
import { crewRoutes } from './handlers/crew'
import { dispatchRoutes } from './handlers/dispatch'
import { hospitalRoutes } from './handlers/hospital'
import { notificationRoutes } from './handlers/notifications'
import { stationRoutes } from './handlers/station'

export type Ctx = { db: Db; params: Record<string, string>; query: URLSearchParams; body: Record<string, unknown> }
export type Handler = (c: Ctx) => unknown
export type RouteDef = [method: string, pattern: string, handler: Handler]

const compiled = [...authRoutes, ...dispatchRoutes, ...crewRoutes, ...hospitalRoutes, ...stationRoutes, ...adminRoutes, ...notificationRoutes].map(
  ([method, pattern, handler]) => {
    const keys: string[] = []
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$')
    return { method, re, keys, handler }
  },
)

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function handle(method: string, url: string, body?: unknown): Promise<unknown> {
  await delay(method === 'GET' ? 80 + Math.random() * 120 : 200 + Math.random() * 250)
  const [path, qs] = url.split('?')
  const db = load()
  const changed = simulate(db)
  for (const r of compiled) {
    if (r.method !== method) continue
    const m = r.re.exec(path)
    if (!m) continue
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
    try {
      const result = r.handler({ db, params, query: new URLSearchParams(qs), body: (body ?? {}) as Record<string, unknown> })
      if (path !== '/dev/reset' && (method !== 'GET' || changed)) save(db)
      return result === undefined ? null : structuredClone(result)
    } catch (e) {
      const err = e as Error & { status?: number; persist?: boolean }
      // A failed login still records the attempt; other failures discard half-applied changes.
      if (err.persist) {
        save(db)
        throw new ApiError(err.status ?? 400, err.message)
      }
      dropCache()
      if (e instanceof ApiError) throw e
      console.error('[mock api]', method, url, e)
      throw new ApiError(500, 'Lỗi hệ thống (mock). Xem console để biết chi tiết.')
    }
  }
  throw new ApiError(404, `Không có API ${method} ${path} (mock)`)
}
