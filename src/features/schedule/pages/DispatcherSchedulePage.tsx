import { useState } from 'react'
import { Box, Button, ButtonBase, CircularProgress, IconButton, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import type { ShiftSlot } from '@/shared/api/types'
import { useNow } from '@/shared/api/useLastSync'
import { timeOf } from '@/shared/lib/format'
import { WEEKDAY } from '@/shared/lib/labels'
import { dayOfWeek, vnDate } from '@/shared/lib/time'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { SectionCard } from '@/shared/ui/SectionCard'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { addDays, DUTY, shiftWeekLabel, useClockIn, useClockOut, useSchedule } from '../api'

const SLOTS: [ShiftSlot, string, string][] = [
  [1, 'Ca 1', '06:00 – 14:00'],
  [2, 'Ca 2', '14:00 – 22:00'],
  [3, 'Ca 3', '22:00 – 06:00'],
]

/** S-02: my dispatch-centre shifts this week, the current shift and clock-in/out. */
export function DispatcherSchedulePage() {
  const [start, setStart] = useState<string | null>(null)
  const [mode, setMode] = useState<'week' | 'month'>('week')
  const { data } = useSchedule(start)
  const clockIn = useClockIn()
  const clockOut = useClockOut()
  const now = useNow(30_000)
  if (!data) return <CircularProgress />
  const today = vnDate()
  const cur = data.current
  const progress = cur ? Math.min(100, ((now - Date.parse(cur.startsAt)) / (Date.parse(cur.endsAt) - Date.parse(cur.startsAt))) * 100) : 0
  const left = cur ? Math.max(0, Date.parse(cur.endsAt) - now) : 0
  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', mb: 2.5, gap: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" component="h1">
            Lịch trực của tôi
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {shiftWeekLabel(data.days)}
          </Typography>
        </Box>
        <IconButton aria-label="Tuần trước" onClick={() => setStart(addDays(data.start, -7))} sx={{ border: 1, borderColor: 'divider' }}>
          <Icon name="arrow_back" />
        </IconButton>
        <Button variant="outlined" onClick={() => setStart(null)}>
          Hôm nay
        </Button>
        <IconButton aria-label="Tuần sau" onClick={() => setStart(addDays(data.start, 7))} sx={{ border: 1, borderColor: 'divider' }}>
          <Icon name="arrow_forward" />
        </IconButton>
        <Stack direction="row" spacing={0.5} sx={{ ml: 2 }}>
          {(['week', 'month'] as const).map((m) => (
            <Button key={m} size="small" variant={mode === m ? 'contained' : 'outlined'} color={mode === m ? 'inherit' : 'primary'} sx={mode === m ? { bgcolor: 'container.secondary' } : undefined} startIcon={mode === m ? <Icon name="check" size={16} /> : undefined} onClick={() => setMode(m)}>
              {m === 'week' ? 'Tuần' : 'Tháng'}
            </Button>
          ))}
        </Stack>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 2, alignItems: 'start' }}>
        <Paper sx={{ overflow: 'hidden' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '110px repeat(7, minmax(0, 1fr))' }}>
            <Box sx={{ p: 1.5, bgcolor: 'surface.low', fontSize: 12, color: 'text.secondary' }}>Ca</Box>
            {data.days.map((d) => {
              const isToday = d === today
              return (
                <Box key={d} sx={{ p: 1, textAlign: 'center', bgcolor: 'surface.low', borderLeft: 1, borderColor: 'surface.high' }}>
                  <Typography variant="caption" sx={{ color: isToday ? 'primary.main' : 'text.secondary', fontWeight: isToday ? 600 : 400 }}>
                    {WEEKDAY[dayOfWeek(d)]}
                  </Typography>
                  <Box sx={{ mx: 'auto', mt: 0.25, width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: isToday ? 'primary.main' : 'transparent', color: isToday ? '#fff' : 'text.primary', fontSize: 14, fontWeight: 500 }}>{d.slice(8)}</Box>
                </Box>
              )
            })}
            {SLOTS.map(([slot, name, hours]) => (
              <Box key={slot} sx={{ display: 'contents' }}>
                <Box sx={{ p: 1.5, borderTop: 1, borderColor: 'surface.high', minHeight: 150 }}>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    {name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {hours}
                  </Typography>
                </Box>
                {data.days.map((d) => {
                  const e = data.entries.find((x) => x.date === d && x.slot === slot)
                  const on = e?.state === 'TODAY'
                  return (
                    <Box key={d} sx={{ p: 0.75, borderTop: 1, borderLeft: 1, borderColor: 'surface.high', bgcolor: d === today ? 'surface.low' : undefined }}>
                      {e && (
                        <ButtonBase sx={{ display: 'block', textAlign: 'left', width: '100%', p: 1, borderRadius: 1, bgcolor: on ? 'primary.main' : e.state === 'MISSED' ? 'container.error' : 'container.primary', color: on ? '#fff' : 'container.onPrimary', opacity: e.state === 'DONE' ? 0.75 : 1 }}>
                          <Typography sx={{ fontSize: 12.5, fontWeight: 500 }}>{e.label}</Typography>
                          <Typography sx={{ fontSize: 11 }}>{DUTY[e.duty]}</Typography>
                          {on && <Box sx={{ mt: 0.5, px: 0.75, borderRadius: 0.5, bgcolor: '#fff', color: 'primary.main', fontSize: 10.5, display: 'inline-block' }}>{cur?.clockIn ? 'Đang trong ca' : 'Chưa vào ca'}</Box>}
                          {e.state === 'MISSED' && <Typography sx={{ fontSize: 10.5, color: 'error.main' }}>Không vào ca</Typography>}
                        </ButtonBase>
                      )}
                    </Box>
                  )
                })}
              </Box>
            ))}
          </Box>
        </Paper>
        <Stack spacing={2}>
          <SectionCard title="Ca hiện tại">
            {cur ? (
              <>
                <Typography variant="h6">{SLOTS.find((s) => s[0] === cur.slot)![1]} · {SLOTS.find((s) => s[0] === cur.slot)![2]}</Typography>
                <LinearProgress variant="determinate" value={progress} sx={{ my: 1.25, height: 4, borderRadius: 2 }} />
                <Typography variant="caption" color="text.secondary" component="p">
                  {cur.clockIn ? `Đã vào ca ${timeOf(cur.clockIn)} (theo lịch) · còn ${Math.floor(left / 3_600_000)} giờ ${String(Math.floor((left % 3_600_000) / 60_000)).padStart(2, '0')} phút · ${cur.label}` : 'Bạn chưa vào ca này.'}
                </Typography>
                {cur.clockIn && !cur.clockOut ? (
                  <Button variant="outlined" fullWidth sx={{ mt: 1.5 }} startIcon={<Icon name="logout" size={18} />} disabled={clockOut.isPending} onClick={() => clockOut.mutate()}>
                    Ra ca
                  </Button>
                ) : (
                  <Button variant="contained" fullWidth sx={{ mt: 1.5 }} startIcon={<Icon name="login" size={18} />} disabled={clockIn.isPending} onClick={() => clockIn.mutate()}>
                    Vào ca
                  </Button>
                )}
              </>
            ) : (
              <>
                <Typography variant="body2" color="text.secondary">
                  Bạn không có ca vào lúc này.
                </Typography>
                <Button variant="outlined" fullWidth sx={{ mt: 1.5 }} onClick={() => clockIn.mutate()}>
                  Vào ca ngoài lịch
                </Button>
              </>
            )}
          </SectionCard>
          {data.coworkers.length > 0 && (
            <SectionCard title="Cùng ca">
              <Stack spacing={1.25}>
                {data.coworkers.map((c) => (
                  <Stack key={c.name} direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                    <UserAvatar name={c.name} />
                    <Box>
                      <Typography variant="body2">{c.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {DUTY[c.duty]}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </SectionCard>
          )}
          <Notice>Lịch do Quản trị viên lập. Chỉ khi đang trong ca mới nhận sự cố mới; ra ca rồi vẫn xử lý tiếp sự cố đang phụ trách.</Notice>
        </Stack>
      </Box>
    </>
  )
}
