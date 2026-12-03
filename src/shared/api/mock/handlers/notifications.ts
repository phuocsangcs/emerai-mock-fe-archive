import { isActiveOrder, me } from '../db'
import type { RouteDef } from '../server'
import { myUnit } from './crew'

export type AppNotification = { id: string; text: string; at: string; link: string; tone: 'error' | 'warning' | 'info' }

/** Bell menu content per role: things that need the user's attention now. */
export const notificationRoutes: RouteDef[] = [
  [
    'GET',
    '/notifications',
    ({ db }) => {
      const u = me(db)
      const out: AppNotification[] = []
      if (u.role === 'DISPATCHER') {
        for (const i of db.incidents.filter((x) => x.status === 'OPEN' && !db.orders.some((o) => o.incidentId === x.id && isActiveOrder(o))))
          out.push({ id: i.id, text: `#${i.id} ${i.priority} chưa điều xe · ${i.title}`, at: i.createdAt, link: `/dispatch/incidents/${i.id}`, tone: i.priority === 'P1' ? 'error' : 'warning' })
        for (const r of db.replacements.filter((x) => x.status === 'PENDING')) {
          const o = db.orders.find((x) => x.id === r.orderId)
          out.push({ id: r.id, text: `Xe báo bất khả kháng · ${o?.id} · #${o?.incidentId}`, at: r.at, link: `/dispatch/incidents/${o?.incidentId}`, tone: 'warning' })
        }
      } else if (u.role === 'HOSPITAL') {
        for (const n of db.notices.filter((x) => x.hospitalId === u.unitId && x.status === 'SENT'))
          out.push({ id: n.id, text: `Thông báo tiếp nhận mới · #${n.incidentId}`, at: n.sentAt, link: `/hospital/notifications/${n.id}`, tone: 'error' })
        for (const n of db.notices.filter((x) => x.hospitalId === u.unitId && (x.status === 'SENT' || x.status === 'OPENED') && x.messages.at(-1)?.from === 'CREW'))
          out.push({ id: n.id + 'm', text: `Kíp xe trả lời · #${n.incidentId}`, at: n.messages.at(-1)!.at, link: `/hospital/notifications/${n.id}`, tone: 'info' })
      } else if (u.role === 'STATION') {
        for (const r of db.replacements.filter((x) => x.status === 'PENDING' && db.units.find((un) => un.id === x.unitId)?.stationId === u.unitId))
          out.push({ id: r.id, text: `Yêu cầu thay xe · ${db.units.find((x) => x.id === r.unitId)?.code}`, at: r.at, link: '/station/operations', tone: 'error' })
        for (const un of db.units.filter((x) => x.stationId === u.unitId && x.status === 'AWAITING_CHECK'))
          out.push({ id: un.id, text: `${un.code} về trạm · chờ kiểm tra sẵn sàng`, at: un.positionAt, link: '/station/operations', tone: 'warning' })
      } else if (u.role === 'ADMIN') {
        for (const a of db.accounts.filter((x) => x.status === 'LOCKED'))
          out.push({ id: a.id, text: `Tài khoản bị khoá · ${a.username}`, at: a.lastLoginAt ?? a.createdAt, link: `/admin/users/${a.id}`, tone: 'warning' })
        out.push({ id: 'health', text: 'AI Triage (LLM) suy giảm · p95 gần ngưỡng', at: new Date(Date.now() - 4 * 60_000).toISOString(), link: '/admin/health', tone: 'warning' })
      } else {
        const { unit } = myUnit(db, u)
        const o = unit ? db.orders.find((x) => x.unitId === unit.id && x.status === 'SENT') : undefined
        if (o) out.push({ id: o.id, text: `Lệnh điều động mới · #${o.incidentId}`, at: o.createdAt, link: `/crew/orders/${o.id}`, tone: 'error' })
        const n = unit ? db.notices.find((x) => db.orders.find((oo) => oo.id === x.orderId)?.unitId === unit.id && (x.status === 'SENT' || x.status === 'OPENED') && x.messages.at(-1)?.from === 'HOSPITAL') : undefined
        if (n) out.push({ id: n.id, text: 'Bệnh viện hỏi đáp', at: n.messages.at(-1)!.at, link: '/crew', tone: 'info' })
      }
      return out.sort((a, b) => b.at.localeCompare(a.at))
    },
  ],
]
