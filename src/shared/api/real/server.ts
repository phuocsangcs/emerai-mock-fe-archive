// Adapter between the screens (which call the paths of the mock API) and the Spring Boot backend.
// Writes go through the handlers of this folder. Reads without a handler here run the mock's own
// read handler on a snapshot built from backend data, so every screen keeps working in both modes.

import { ApiError } from '../mock/db'
import { adminRoutes as mockAdmin } from '../mock/handlers/admin'
import { authRoutes as mockAuth } from '../mock/handlers/auth'
import { crewRoutes as mockCrew } from '../mock/handlers/crew'
import { dispatchRoutes as mockDispatch } from '../mock/handlers/dispatch'
import { hospitalRoutes as mockHospital } from '../mock/handlers/hospital'
import { notificationRoutes as mockNotifications } from '../mock/handlers/notifications'
import { stationRoutes as mockStation } from '../mock/handlers/station'
import type { RouteDef } from '../mock/server'
import { adminRoutes, stationRoutes } from './admin'
import { crewRoutes, hospitalRoutes } from './crew'
import { authRoutes, dispatchRoutes } from './dispatch'
import { snapshot } from './snapshot'

export type RealCtx = {
  params: Record<string, string>
  query: URLSearchParams
  body: Record<string, unknown>
  /** Runs the mock's read handler of this path on the current snapshot. */
  passthrough: () => Promise<unknown>
  /** Runs the mock's handler of another path on a fresh snapshot. */
  viaMock: (method: string, path: string) => Promise<unknown>
}
export type RealRoute = [
  method: string,
  pattern: string,
  handler: (c: RealCtx) => Promise<unknown> | unknown,
]

const compile = <H>(routes: [string, string, H][]) =>
  routes.map(([method, pattern, handler]) => {
    const keys: string[] = []
    const re = new RegExp(
      '^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$',
    )
    return { method, re, keys, handler }
  })

const real = compile<RealRoute[2]>([
  ...authRoutes,
  ...dispatchRoutes,
  ...crewRoutes,
  ...hospitalRoutes,
  ...stationRoutes,
  ...adminRoutes,
])
// Mock writes are never used against the backend; only their reads, on snapshot data.
const mock = compile<RouteDef[2]>(
  [
    ...mockAuth,
    ...mockDispatch,
    ...mockCrew,
    ...mockHospital,
    ...mockStation,
    ...mockAdmin,
    ...mockNotifications,
  ].filter(([m]) => m === 'GET'),
)

function match<T extends { method: string; re: RegExp; keys: string[] }>(
  list: T[],
  method: string,
  path: string,
) {
  for (const r of list) {
    if (r.method !== method) continue
    const m = r.re.exec(path)
    if (m)
      return {
        r,
        params: Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])),
      }
  }
  return null
}

async function runMock(method: string, url: string, fresh = false) {
  const [path, qs] = url.split('?')
  const hit = match(mock, method, path)
  if (!hit) throw new ApiError(404, `Chưa nối màn hình này với backend: ${method} ${path}`)
  const s = await snapshot(fresh ? 0 : undefined)
  // Handlers may reshape the data they read: give each one its own copy.
  const db = structuredClone(s.db)
  return hit.r.handler({ db, params: hit.params, query: new URLSearchParams(qs), body: {} })
}

export async function handle(method: string, url: string, body?: unknown): Promise<unknown> {
  const [path, qs] = url.split('?')
  const query = new URLSearchParams(qs)
  const hit = match(real, method, path)
  try {
    if (hit)
      return (
        (await hit.r.handler({
          params: hit.params,
          query,
          body: (body ?? {}) as Record<string, unknown>,
          passthrough: () => runMock(method, url),
          viaMock: (m, p) => runMock(m, p, true),
        })) ?? null
      )
    if (method !== 'GET')
      throw new ApiError(501, `Thao tác này chưa nối với backend: ${method} ${path}`)
    return (await runMock(method, url)) ?? null
  } catch (e) {
    if (e instanceof ApiError) throw e
    const err = e as Error & { status?: number }
    if (err.status) throw new ApiError(err.status, err.message)
    console.error('[api]', method, url, e)
    throw new ApiError(500, 'Lỗi xử lý dữ liệu từ máy chủ. Xem console để biết chi tiết.')
  }
}
