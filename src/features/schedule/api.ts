import { useApi } from '@/shared/api/hooks'
import type { ShiftSlot } from '@/shared/api/types'
import { addDays, isoWeek } from '@/shared/lib/time'

export type ScheduleEntry = { date: string; slot: ShiftSlot; label: string; duty: 'LEAD' | 'MAIN' | 'SUB'; state: 'DONE' | 'TODAY' | 'UPCOMING' | 'MISSED'; clockIn: string | null; clockOut: string | null; startsAt: string; endsAt: string }
export type ScheduleWeek = { start: string; days: string[]; entries: ScheduleEntry[]; current: ScheduleEntry | null; coworkers: { name: string; duty: ScheduleEntry['duty'] }[] }

export const useSchedule = (start: string | null) => useApi<ScheduleWeek>(['schedule', start], `/schedule/week${start ? `?start=${start}` : ''}`, { live: 15_000 })
export { useClockIn, useClockOut } from '@/shared/api/clock'

export const DUTY = { LEAD: 'Trưởng ca', MAIN: 'Trực chính', SUB: 'Trực phụ' } as const

export const shiftWeekLabel = (days: string[]) => {
  const week = isoWeek(days[0])
  const f = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`
  return `Tuần ${week} · ${f(days[0])} – ${f(days[6])}/${days[6].slice(0, 4)}`
}

export { addDays }
