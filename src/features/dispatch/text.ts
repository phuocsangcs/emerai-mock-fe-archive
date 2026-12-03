import type { OrderView } from '@/shared/api/views'
import { timeOf } from '@/shared/lib/format'

export { callerOf, symptomLines } from '@/shared/lib/caseFacts'

/** Time and place of an order in words: "Còn khoảng 6 phút", "Tới hiện trường lúc 16:20"… */
export function orderTime(o: OrderView) {
  const moving =
    (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING') &&
    o.progress !== null &&
    o.progress < 1
  // The crew is three people (doctor, nurse, driver); the order starts when all have confirmed.
  if (o.status === 'SENT') return `${o.acceptedBy.length}/3 thành viên đã xác nhận`
  if (o.status === 'SUPERSEDED') return o.completedAt ? `Thay lúc ${timeOf(o.completedAt)}` : null
  if (moving && o.remainingMin !== null) return `Còn khoảng ${o.remainingMin} phút`
  if (o.status === 'ON_SCENE') return `Tới hiện trường lúc ${timeOf(o.arrivedAt)}`
  if (o.status === 'COMPLETED') return `Hoàn tất lúc ${timeOf(o.completedAt)}`
  return null
}
