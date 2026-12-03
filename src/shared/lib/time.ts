// Calendar helpers pinned to Asia/Ho_Chi_Minh (UTC+7, no DST), independent of the browser zone.
// Calendar days are 'YYYY-MM-DD' strings.

import { SHIFT_HOURS, type ShiftSlot } from '@/shared/api/types'

const OFFSET_MS = 7 * 3_600_000

const shifted = (d: Date | number) => new Date((typeof d === 'number' ? d : d.getTime()) + OFFSET_MS)

/** Calendar day in Vietnam. */
export const vnDate = (d: Date | number = Date.now()) => shifted(d).toISOString().slice(0, 10)

/** Hour of day in Vietnam (0–23). */
export const vnHour = (d: Date | number = Date.now()) => shifted(d).getUTCHours()

/** 0 = Sunday … 6 = Saturday. */
export const dayOfWeek = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()

export const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const mondayOf = (date: string) => addDays(date, -((dayOfWeek(date) + 6) % 7))

/** The instant of `hour`:00 Vietnam time on `date`. */
export const atVn = (date: string, hour: number) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+07:00`)

/** Shift slot of a moment: 1 = 06–14, 2 = 14–22, 3 = 22–06. */
export function currentSlot(d: Date | number = Date.now()): ShiftSlot {
  const h = vnHour(d)
  return h >= SHIFT_HOURS[1][0] && h < SHIFT_HOURS[1][1] ? 1 : h >= SHIFT_HOURS[2][0] && h < SHIFT_HOURS[2][1] ? 2 : 3
}

/** The day a shift belongs to: slot 3 after midnight belongs to the previous day. */
export const shiftDate = (d: Date | number = Date.now()) => (vnHour(d) < 6 ? vnDate(shifted(d).getTime() - OFFSET_MS - 86_400_000) : vnDate(d))

export const slotStart = (date: string, slot: ShiftSlot) => atVn(date, SHIFT_HOURS[slot][0])
export const slotEnd = (date: string, slot: ShiftSlot) => new Date(slotStart(date, slot).getTime() + 8 * 3_600_000)

/** ISO week number of a calendar day. */
export function isoWeek(date: string) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7))
  const week1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4))
  return 1 + Math.round(((d.getTime() - week1.getTime()) / 86_400_000 - 3 + ((week1.getUTCDay() + 6) % 7)) / 7)
}
