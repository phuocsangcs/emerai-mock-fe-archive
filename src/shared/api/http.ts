// HTTP client used by every feature. With VITE_USE_MOCK unset or "true" requests go to the
// in-browser mock backend (src/shared/api/mock); with VITE_USE_MOCK=false they go through the
// adapter in src/shared/api/real, which calls the Spring Boot backend (/api/v1). Screens use the
// same paths and get the same shapes in both modes.

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const { handle } = USE_MOCK ? await import('./mock/server') : await import('./real/server')
  try {
    return (await handle(method, path, body)) as T
  } catch (e) {
    const err = e as { status?: number; message: string }
    throw new HttpError(err.status ?? 500, err.message)
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T = void>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T = void>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T = void>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e))
