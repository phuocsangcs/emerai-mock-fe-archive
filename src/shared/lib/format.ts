// Formatting helpers shared by every workspace. All times are shown in Asia/Ho_Chi_Minh.

const TZ = 'Asia/Ho_Chi_Minh'

const hm = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ })
const dmy = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ })
const dm = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: TZ })

/** 14:02 */
export const timeOf = (iso?: string | null) => (iso ? hm.format(new Date(iso)) : '—')

/** 10/11/2026 */
export const dateOf = (iso?: string | null) => (iso ? dmy.format(new Date(iso)) : '—')

/** 10/11 */
export const dayMonthOf = (iso?: string | null) => (iso ? dm.format(new Date(iso)) : '—')

/** 10/11/2026 13:58 */
export const dateTimeOf = (iso?: string | null) => (iso ? `${dateOf(iso)} ${timeOf(iso)}` : '—')

export const minutesBetween = (a: string, b: string | number = Date.now()) =>
  ((typeof b === 'number' ? b : Date.parse(b)) - Date.parse(a)) / 60_000

/** Elapsed time as mm:ss (or h:mm:ss after an hour): 02:14 */
export function elapsed(fromIso: string, to: number = Date.now()) {
  const s = Math.max(0, Math.floor((to - Date.parse(fromIso)) / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const pad = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

/** "2 giây trước", "5 phút trước", "3 giờ trước" */
export function ago(iso?: string | null, now: number = Date.now()) {
  if (!iso) return '—'
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  if (s < 60) return `${s} giây trước`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} phút trước`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} giờ trước`
  return `${Math.round(h / 24)} ngày trước`
}

/** 0903 ••• 218 */
export const maskPhone = (phone: string) => {
  const d = phone.replace(/\D/g, '')
  return d.length < 7 ? phone : `${d.slice(0, 4)} ••• ${d.slice(-3)}`
}

/** 0903 456 218 */
export const formatPhone = (phone: string) => {
  const d = phone.replace(/\D/g, '')
  return d.length === 10 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}` : phone
}

/** 1,8 km */
export const km = (v: number) => `${v.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km`

/** 8,4′ */
export const decimal = (v: number, digits = 1) =>
  v.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits })

/** Initials for an avatar: "Nguyễn Thu Hà" → "TH". Strips title prefixes such as "BS.". */
export const initials = (name: string) =>
  name
    .replace(/^(BS|ĐD|LX|KTV)\.\s*/, '')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')

/** h***@emerai.vn */
export const maskEmail = (email: string) => {
  const [user, domain] = email.split('@')
  return domain ? `${user[0]}***@${domain}` : email
}
