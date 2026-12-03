import { useState } from 'react'
import { Box, CircularProgress, IconButton, Paper, Stack, Typography } from '@mui/material'
import { timeOf } from '@/shared/lib/format'
import { SLOT_LABEL, WEEKDAY_LONG } from '@/shared/lib/labels'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { dayOfWeek, vnDate } from '@/shared/lib/time'
import { Icon } from '@/shared/ui/Icon'
import { StatusChip } from '@/shared/ui/StatusChip'
import { addDays, shiftWeekLabel, useSchedule } from '../api'

/** C-03: the crew member's week, one card per day. */
export function CrewSchedulePage() {
  const [start, setStart] = useState<string | null>(null)
  const { data } = useSchedule(start)
  if (!data) return <CircularProgress sx={{ m: 'auto' }} />
  const today = vnDate()
  return (
    <>
      <MobileHeader
        title="Lịch trực"
        subtitle={shiftWeekLabel(data.days)}
        actions={
          <>
            <IconButton aria-label="Tuần trước" onClick={() => setStart(addDays(data.start, -7))}>
              <Icon name="arrow_back" />
            </IconButton>
            <IconButton aria-label="Tuần sau" onClick={() => setStart(addDays(data.start, 7))}>
              <Icon name="arrow_forward" />
            </IconButton>
          </>
        }
      />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
        {data.days.map((d) => {
          const entries = data.entries.filter((e) => e.date === d)
          const wd = WEEKDAY_LONG[dayOfWeek(d)]
          const head = `${wd} ${d.slice(8)}/${d.slice(5, 7)}${d === today ? ' · hôm nay' : ''}`
          if (!entries.length)
            return (
              <Paper key={d} sx={{ p: 2, display: 'flex', alignItems: 'center' }}>
                <Typography variant="subtitle1" sx={{ flex: 1, fontWeight: 400 }}>
                  {head}
                </Typography>
                <StatusChip label="Nghỉ" />
              </Paper>
            )
          return entries.map((e) => (
            <Paper key={d + e.slot} sx={{ p: 2, borderColor: e.state === 'TODAY' ? 'primary.main' : undefined }}>
              <Stack direction="row" sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle1" sx={{ flex: 1, fontWeight: 400 }}>
                  {head}
                </Typography>
                {e.state === 'DONE' && <StatusChip label={`Đã vào ca ${timeOf(e.clockIn)}`} tone="success" />}
                {e.state === 'TODAY' && <StatusChip label={e.clockIn ? `Đã vào ca ${timeOf(e.clockIn)}` : 'Chưa vào ca'} tone={e.clockIn ? 'success' : 'caution'} />}
                {e.state === 'UPCOMING' && <StatusChip label="Sắp tới" />}
                {e.state === 'MISSED' && <StatusChip label="Không vào ca" tone="error" />}
              </Stack>
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                {SLOT_LABEL[e.slot]}
              </Typography>
              <Box sx={{ mt: 0.25 }}>
                <Typography variant="body1" sx={{ fontSize: 15 }}>
                  {e.label}
                  {e.clockOut ? ` · ra ca ${timeOf(e.clockOut)}` : ''}
                </Typography>
              </Box>
            </Paper>
          ))
        })}
      </Stack>
    </>
  )
}
