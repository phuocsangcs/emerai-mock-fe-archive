import { Stack } from '@mui/material'
import type { HospitalView } from '@/shared/api/views'
import { LOAD } from '@/shared/lib/labels'
import { StatusChip } from './StatusChip'

/** Specialty tags of a hospital (D-06, AD-09). */
export function SpecialtyChips({ items }: { items: string[] }) {
  return (
    <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>
      {items.map((s) => (
        <StatusChip key={s} label={s} tone="info" />
      ))}
    </Stack>
  )
}

/** Reported load, or "dữ liệu cũ" after 15 minutes without a report. */
export function LoadChip({ h, now }: { h: HospitalView; now: number }) {
  if (!h.load) return <StatusChip label="Chưa báo" tone="neutral" />
  if (h.stale) return <StatusChip label={`${Math.round((now - Date.parse(h.reportedAt!)) / 60_000)} phút · dữ liệu cũ`} tone="caution" />
  return <StatusChip label={LOAD[h.load].label} tone={LOAD[h.load].tone} />
}

