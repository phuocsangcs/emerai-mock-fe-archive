import { audit, fail, me, nextId, resetDb, sessionUser, sessionUserId, setSessionUser } from '../db'
import { DEMO_PASSWORD } from '../seed'
import type { RouteDef } from '../server'

const MAX_ATTEMPTS = 5

export const authRoutes: RouteDef[] = [
  [
    'POST',
    '/auth/login',
    ({ db, body }) => {
      const username = String(body.username ?? '').trim().toLowerCase()
      const a = db.accounts.find((x) => x.username === username)
      // Unknown usernames take the "account not usable" branch and do not count attempts.
      if (!a || a.status === 'DISABLED') fail(403, 'Tài khoản không tồn tại hoặc đã bị vô hiệu hoá. Liên hệ Quản trị viên CNTT.')
      if (a!.status === 'LOCKED') fail(423, 'Tài khoản đang bị khoá do nhập sai mật khẩu nhiều lần. Liên hệ Quản trị viên CNTT để mở khoá.')
      if (body.password !== a!.password) {
        a!.failedAttempts += 1
        const left = MAX_ATTEMPTS - a!.failedAttempts
        audit(db, { category: 'AUTH', action: 'Đăng nhập', target: `Sai mật khẩu (lần ${a!.failedAttempts}/${MAX_ATTEMPTS})`, result: 'FAIL', actor: a!.username, actorId: a!.id })
        if (left <= 0) {
          a!.status = 'LOCKED'
          audit(db, { category: 'AUTH', action: 'Khoá tài khoản', target: `${a!.username} · ${MAX_ATTEMPTS} lần sai mật khẩu liên tiếp`, result: 'WARN', actor: a!.username, actorId: a!.id })
          // Locking must be saved even though the request fails.
          throw Object.assign(new Error('Tài khoản đã bị khoá do nhập sai 5 lần. Liên hệ Quản trị viên CNTT để mở khoá.'), { status: 423, persist: true })
        }
        throw Object.assign(new Error(`Mật khẩu không đúng. Còn ${left} lần thử trước khi tài khoản bị khoá tạm thời.`), { status: 401, persist: true })
      }
      a!.failedAttempts = 0
      a!.lastLoginAt = new Date().toISOString()
      setSessionUser(a!.id)
      db.sessions.unshift({ id: nextId(db, 'session', 'ses-'), userId: a!.id, device: navigator.userAgent.includes('Mobile') ? 'EmerAI PWA · Android' : 'Chrome · ' + (navigator.platform.startsWith('Mac') ? 'macOS' : 'Windows'), ip: '192.168.10.23', startedAt: a!.lastLoginAt, active: true })
      audit(db, { category: 'AUTH', action: 'Đăng nhập', target: 'Thành công', result: 'SUCCESS' })
      return { user: sessionUser(db, a!.id), mustChangePassword: a!.mustChangePassword }
    },
  ],
  [
    'POST',
    '/auth/logout',
    ({ db }) => {
      const id = sessionUserId()
      if (id) {
        const s = db.sessions.find((x) => x.userId === id && x.active)
        if (s) s.active = false
        audit(db, { category: 'AUTH', action: 'Đăng xuất', target: '', result: 'SUCCESS' })
      }
      setSessionUser(null)
    },
  ],
  ['GET', '/auth/me', ({ db }) => sessionUser(db, me(db).id)],
  [
    'GET',
    '/auth/sessions',
    ({ db }) => {
      const u = me(db)
      return db.sessions.filter((s) => s.userId === u.id).map((s, i) => ({ ...s, current: i === 0 && s.active }))
    },
  ],
  [
    'POST',
    '/auth/sessions/logout-others',
    ({ db }) => {
      const u = me(db)
      db.sessions.filter((s) => s.userId === u.id).forEach((s, i) => i > 0 && (s.active = false))
    },
  ],
  [
    'POST',
    '/auth/password',
    ({ db, body }) => {
      const u = me(db)
      if (body.current !== u.password) fail(400, 'Mật khẩu hiện tại không đúng.')
      const next = String(body.next ?? '')
      if (next.length < 12 || !/[a-z]/.test(next) || !/[A-Z]/.test(next) || !/\d/.test(next)) fail(400, 'Mật khẩu mới chưa đủ mạnh.')
      if (next === u.password) fail(400, 'Mật khẩu mới phải khác mật khẩu gần nhất.')
      u.password = next
      u.mustChangePassword = false
      db.sessions.filter((s) => s.userId === u.id).forEach((s, i) => i > 0 && (s.active = false))
      audit(db, { category: 'AUTH', action: 'Đổi mật khẩu', target: u.username, result: 'SUCCESS' })
    },
  ],
  [
    'GET',
    '/auth/demo-accounts',
    ({ db }) =>
      ['u-ha', 'u-tminh', 'u-hoa', 'u-tai', 'u-ngocanh', 'u-tung', 'u-nam'].map((id) => {
        const a = db.accounts.find((x) => x.id === id)!
        return { username: a.username, name: a.displayName, role: a.role, password: DEMO_PASSWORD, status: a.status }
      }),
  ],
  [
    'POST',
    '/dev/reset',
    () => {
      resetDb()
      setSessionUser(null)
    },
  ],
]
