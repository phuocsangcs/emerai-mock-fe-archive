import type { ReactNode } from 'react'
import { Box, ButtonBase, Paper, Stack, Typography } from '@mui/material'
import type { ShiftSlot } from '@/shared/api/types'
import { SLOT_SHORT, WEEKDAY } from '@/shared/lib/labels'
import { dayOfWeek, vnDate } from '@/shared/lib/time'
import { Icon } from './Icon'

export type ShiftCell<T> = { date: string; slot: ShiftSlot; items: T[]; warnings: string[] }

type Props<T> = {
  days: string[]
  cells: ShiftCell<T>[]
  /** "3 đơn vị", "4 người" */
  countLabel: (n: number) => string
  /** Short token per item: "A", "TH". */
  token: (item: T) => string
  selected?: { date: string; slot: ShiftSlot } | null
  onSelect?: (date: string, slot: ShiftSlot) => void
  footer?: ReactNode
}

/** Week × 3-shift roster (ST-04 station units, AD-06 dispatch-centre staff). */
export function ShiftGrid<T>({ days, cells, countLabel, token, selected, onSelect }: Props<T>) {
  const today = vnDate()
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: '90px repeat(7, minmax(0, 1fr))' }}>
        <Box sx={{ p: 1.25, bgcolor: 'surface.low', fontSize: 12, color: 'text.secondary' }}>Ca</Box>
        {days.map((d) => (
          <Box key={d} sx={{ p: 1.25, textAlign: 'center', bgcolor: 'surface.low', borderLeft: 1, borderColor: 'surface.high', fontSize: 13, fontWeight: 500, color: d === today ? 'primary.main' : 'text.primary' }}>
            {WEEKDAY[dayOfWeek(d)]} {d.slice(8)}
          </Box>
        ))}
        {([1, 2, 3] as ShiftSlot[]).map((slot) => (
          <Box key={slot} sx={{ display: 'contents' }}>
            <Box sx={{ p: 1.25, borderTop: 1, borderColor: 'surface.high', minHeight: 130 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                Ca {slot}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {SLOT_SHORT[slot]}
              </Typography>
            </Box>
            {days.map((d) => {
              const c = cells.find((x) => x.date === d && x.slot === slot)
              const dup = c?.warnings.some((w) => w.startsWith('Trùng'))
              const short = c?.warnings.find((w) => w.startsWith('Thiếu'))
              const on = selected?.date === d && selected.slot === slot
              return (
                <Box key={d} sx={{ p: 0.75, borderTop: 1, borderLeft: 1, borderColor: 'surface.high' }}>
                  <ButtonBase
                    onClick={() => onSelect?.(d, slot)}
                    sx={{
                      display: 'block',
                      textAlign: 'left',
                      width: '100%',
                      p: 1,
                      borderRadius: 1,
                      bgcolor: dup ? 'container.error' : short ? 'status.transporting.container' : 'container.primary',
                      outline: on ? 2 : 0,
                      outlineColor: 'primary.main',
                    }}
                  >
                    <Typography sx={{ fontSize: 12.5, fontWeight: 500, color: dup ? 'error.main' : short ? 'warning.main' : 'container.onPrimary' }}>{countLabel(c?.items.length ?? 0)}</Typography>
                    <Stack direction="row" sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                      {(c?.items ?? []).slice(0, 5).map((it, i) => (
                        <Box key={i} sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: '#fff', border: 1, borderColor: 'outline.variant', ml: i ? -0.5 : 0, fontSize: 9.5, fontWeight: 600, display: 'grid', placeItems: 'center' }}>
                          {token(it)}
                        </Box>
                      ))}
                    </Stack>
                    {(dup || short) && (
                      <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, alignItems: 'center', color: dup ? 'error.main' : 'warning.main' }}>
                        <Icon name={dup ? 'error' : 'warning'} size={13} />
                        <Typography sx={{ fontSize: 11 }}>{dup ? 'Trùng ca' : short}</Typography>
                      </Stack>
                    )}
                  </ButtonBase>
                </Box>
              )
            })}
          </Box>
        ))}
      </Box>
    </Paper>
  )
}
