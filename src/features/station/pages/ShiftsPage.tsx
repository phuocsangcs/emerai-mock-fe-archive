import { useEffect, useState } from 'react'
import { Box, Button, CircularProgress, IconButton, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import type { ShiftSlot } from '@/shared/api/types'
import { WEEKDAY_LONG } from '@/shared/lib/labels'
import { addDays, dayOfWeek, isoWeek } from '@/shared/lib/time'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { ShiftGrid } from '@/shared/ui/ShiftGrid'
import { useCopyWeek, useSaveShift, useShifts, useStationProfile } from '../api'

/** ST-04: weekly roster of the station's units, with overlap and staffing warnings. */
export function ShiftsPage() {
  const [start, setStart] = useState<string | null>(null)
  const { data } = useShifts(start)
  const station = useStationProfile()
  const [sel, setSel] = useState<{ date: string; slot: ShiftSlot } | null>(null)
  const [ids, setIds] = useState<string[]>([])
  const save = useSaveShift(() => {})
  const copy = useCopyWeek()
  const cell = data?.cells.find((c) => c.date === sel?.date && c.slot === sel?.slot)
  useEffect(() => setIds(cell?.items.map((i) => i.id) ?? []), [cell])
  if (!data) return <CircularProgress />
  const f = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
  const conflicts = data.cells.filter((c) => c.warnings.some((w) => w.startsWith('Trùng')))
  const free = data.options.filter((o) => !ids.includes(o.id))
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 290px', gap: 2, alignItems: 'start' }}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h5" component="h1">
              Lập lịch ca trực
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Tuần {isoWeek(data.days[0])} · {f(data.days[0])} – {f(data.days[6])}/{data.days[6].slice(0, 4)} · {station.data?.name}
            </Typography>
          </Box>
          <IconButton aria-label="Tuần trước" onClick={() => setStart(addDays(data.start, -7))} sx={{ border: 1, borderColor: 'divider' }}>
            <Icon name="arrow_back" />
          </IconButton>
          <Button variant="outlined" onClick={() => setStart(null)}>
            Tuần này
          </Button>
          <IconButton aria-label="Tuần sau" onClick={() => setStart(addDays(data.start, 7))} sx={{ border: 1, borderColor: 'divider' }}>
            <Icon name="arrow_forward" />
          </IconButton>
          <Button variant="contained" color="inherit" sx={{ bgcolor: 'container.primary', color: 'container.onPrimary' }} startIcon={<Icon name="content_copy" size={18} />} disabled={copy.isPending} onClick={() => copy.mutate(data.start)}>
            Sao chép tuần trước
          </Button>
        </Stack>
        <ShiftGrid days={data.days} cells={data.cells} countLabel={(n) => `${n} đơn vị`} token={(i) => i.code.slice(-1)} selected={sel} onSelect={(date, slot) => setSel({ date, slot })} />
      </Box>
      <Paper sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 400 }}>
        {sel && cell ? (
          <>
            <Typography variant="h6">
              Ca {sel.slot} · {WEEKDAY_LONG[dayOfWeek(sel.date)]} {f(sel.date)}
            </Typography>
            {cell.warnings.map((w) => (
              <Notice key={w} tone={w.startsWith('Trùng') ? 'error' : 'caution'}>
                {w}
              </Notice>
            ))}
            {ids.map((id, i) => (
              <Stack key={id} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TextField select fullWidth size="medium" label={`Đơn vị ${i + 1}`} value={id} onChange={(e) => setIds(ids.map((x) => (x === id ? e.target.value : x)))} error={cell.warnings.some((w) => w.startsWith('Trùng') && w.includes(data.options.find((o) => o.id === id)?.code ?? '§'))}>
                  {[data.options.find((o) => o.id === id)!, ...free].filter(Boolean).map((o) => (
                    <MenuItem key={o.id} value={o.id}>
                      {o.label}
                    </MenuItem>
                  ))}
                </TextField>
                <IconButton aria-label="Bỏ đơn vị" onClick={() => setIds(ids.filter((x) => x !== id))}>
                  <Icon name="close" />
                </IconButton>
              </Stack>
            ))}
            {free.length > 0 && (
              <Button startIcon={<Icon name="add" size={18} />} sx={{ alignSelf: 'flex-start' }} onClick={() => setIds([...ids, free[0].id])}>
                Thêm đơn vị
              </Button>
            )}
            {sel.slot === 3 && cell.warnings.some((w) => w.startsWith('Trùng')) && free[0] && (
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'primary.main' }}>
                <Icon name="swap_horiz" size={16} />
                <Typography variant="caption">Đề xuất thay bằng: {free[0].label} (trống ca 3)</Typography>
              </Stack>
            )}
            <Box sx={{ flex: 1 }} />
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <Button variant="outlined" onClick={() => setSel(null)}>
                Huỷ
              </Button>
              <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={save.isPending} onClick={() => save.mutate({ ...sel, unitIds: ids })}>
                Lưu ca
              </Button>
            </Stack>
          </>
        ) : (
          <>
            <Typography variant="subtitle1">Chọn một ô để sửa ca</Typography>
            <Typography variant="body2" color="text.secondary">
              Mỗi ô là một ca trong ngày. Ô cam: thiếu đơn vị; ô đỏ: một đơn vị trực hai ca liên tiếp (vượt 12 giờ/ngày).
            </Typography>
            {conflicts.map((c) => (
              <Notice key={c.date + c.slot} tone="error" action={<Button size="small" onClick={() => setSel({ date: c.date, slot: c.slot })}>Xem</Button>}>
                Ca {c.slot} · {f(c.date)}: trùng ca
              </Notice>
            ))}
          </>
        )}
      </Paper>
    </Box>
  )
}
