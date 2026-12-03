// HTTP client for the Spring Boot backend (/api/v1). The access token (JWT, 10 minutes) is kept
// per tab; the refresh token is an httpOnly cookie the browser sends to /api/v1/auth only.

import { ApiError } from '../mock/db'

const BASE = '/api/v1'
const TOKEN_KEY = 'emerai.token'

export const token = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t: string | null) =>
    t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY),
}

type Problem = {
  title?: string
  detail?: string
  code?: string
  errors?: { field: string; message: string }[]
}

/** Vietnamese text for the stable error codes of the backend (RFC 9457 `code`). */
const CODE_TEXT: Record<string, string> = {
  STALE_VERSION: 'Ca vừa được người khác cập nhật. Tải lại rồi thử lại.',
  PASSWORD_CHANGE_REQUIRED: 'Cần đổi mật khẩu trước khi dùng hệ thống.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  NOT_FOUND: 'Không tìm thấy dữ liệu.',
  R8: 'Mức đã chọn thấp hơn mức sàn của tiêu chí đã xác nhận. Ghi lý do hạ mức.',
}

function problemText(status: number, p: Problem | null) {
  if (p?.code && CODE_TEXT[p.code]) return CODE_TEXT[p.code]
  if (p?.errors?.length)
    return 'Dữ liệu chưa hợp lệ: ' + p.errors.map((e) => `${e.field} ${e.message}`).join('; ')
  if (p?.detail) return p.detail
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
  if (status === 403) return CODE_TEXT.ACCESS_DENIED
  if (status === 404) return CODE_TEXT.NOT_FOUND
  if (status >= 500) return 'Máy chủ gặp lỗi. Thử lại sau ít phút.'
  return p?.title ?? `Lỗi ${status}`
}

let refreshing: Promise<boolean> | null = null

/** Gets a new access token with the refresh cookie. One refresh at a time for the whole tab. */
export function refresh(): Promise<boolean> {
  refreshing ??= fetch(BASE + '/auth/refresh', { method: 'POST', credentials: 'include' })
    .then(async (r) => {
      if (!r.ok) return false
      token.set(((await r.json()) as { accessToken: string }).accessToken)
      return true
    })
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0))
  return refreshing
}

async function send<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const t = token.get()
  const res = await fetch(BASE + path, {
    method,
    credentials: 'include',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError(503, 'Không kết nối được máy chủ EmerAI. Kiểm tra backend đã chạy chưa.')
  })
  if (res.status === 401 && !retried && !path.startsWith('/auth/') && (await refresh()))
    return send(method, path, body, true)
  if (!res.ok) {
    let p: Problem | null = null
    try {
      p = (await res.json()) as Problem
    } catch {
      /* not JSON */
    }
    throw Object.assign(new ApiError(res.status, problemText(res.status, p)), { code: p?.code })
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const be = {
  get: <T>(path: string) => send<T>('GET', path),
  post: <T = void>(path: string, body: unknown = {}) => send<T>('POST', path, body),
  put: <T = void>(path: string, body: unknown = {}) => send<T>('PUT', path, body),
  delete: <T = void>(path: string) => send<T>('DELETE', path),
}

/** GET that returns `fallback` when the role may not read it (403) or it does not exist (404). */
export async function tryGet<T>(path: string, fallback: T): Promise<T> {
  try {
    return (await be.get<T>(path)) ?? fallback
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return fallback
    throw e
  }
}
