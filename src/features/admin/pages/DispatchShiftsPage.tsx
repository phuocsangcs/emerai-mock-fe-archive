import { useEffect, useState } from 'react'
import { Box, Button, CircularProgress, IconButton, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import type { ShiftSlot } from '@/shared/api/types'
import type { CenterShiftItem } from '@/shared/api/views'
import { WEEKDAY_LONG } from '@/shared/lib/labels'
import { addDays, dayOfWeek, isoWeek } from '@/shared/lib/time'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { ShiftGrid } from '@/shared/ui/ShiftGrid'
import { useCenterShifts, useCopyCenterWeek, useSaveCenterShift } from '../api'

const DUTY = { LEAD: 'Trưởng ca', MAIN: 'Trực chính', SUB: 'Trực phụ' } as const

/** AD-06: dispatch-centre roster, each shift needs 1 lead + 3 dispatchers. */
export function DispatchShiftsPage() {
  const [start, setStart] = useState<string | null>(null)
  const { data } = useCenterShifts(start)
  const [sel, setSel] = useState<{ date: string; slot: ShiftSlot } | null>(null)
  const [members, setMembers] = useState<CenterShiftItem[]>([])
  const save = useSaveCenterShift()
  const copy = useCopyCenterWeek()
  const cell = data?.cells.find((c) => c.date === sel?.date && c.slot === sel?.slot)
  useEffect(() => setMembers(cell?.items ?? []), [cell])
  if (!data) return <CircularProgress />
  const f = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
  const free = data.options.filter((o) => !members.some((m) => m.id === o.id))
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 2, alignItems: 'start' }}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h5" component="h1">
              Ca trực trung tâm điều phối
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Tuần {isoWeek(data.days[0])} · {f(data.days[0])} – {f(data.days[6])}/{data.days[6].slice(0, 4)} · mỗi ca cần 1 trưởng ca + 3 điều phối viên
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
        <ShiftGrid days={data.days} cells={data.cells} countLabel={(n) => `${n} người`} token={(i) => i.initials} selected={sel} onSelect={(date, slot) => setSel({ date, slot })} />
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
            {members.map((m) => (
              <Stack key={m.id} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TextField size="small" fullWidth label={m.name} select value={m.duty} onChange={(e) => setMembers(members.map((x) => (x.id === m.id ? { ...x, duty: e.target.value as CenterShiftItem['duty'] } : x)))}>
                  {Object.entries(DUTY).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
                <IconButton aria-label={`Bỏ ${m.name}`} onClick={() => setMembers(members.filter((x) => x.id !== m.id))}>
                  <Icon name="close" />
                </IconButton>
              </Stack>
            ))}
            {free.length > 0 && (
              <TextField select size="small" label="Thêm người vào ca" value="" onChange={(e) => setMembers([...members, { ...free.find((o) => o.id === e.target.value)!, duty: 'MAIN' }])}>
                {free.map((o) => (
                  <MenuItem key={o.id} value={o.id}>
                    {o.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <Box sx={{ flex: 1 }} />
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <Button variant="outlined" onClick={() => setSel(null)}>
                Huỷ
              </Button>
              <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={save.isPending} onClick={() => save.mutate({ ...sel, members: members.map((m) => ({ userId: m.id, duty: m.duty })) })}>
                Lưu ca
              </Button>
            </Stack>
          </>
        ) : (
          <>
            <Typography variant="subtitle1">Chọn một ô để xếp người</Typography>
            <Typography variant="body2" color="text.secondary">
              Ô cam: thiếu người hoặc thiếu trưởng ca. Ô đỏ: một người trực hai ca liên tiếp (vượt 12 giờ/ngày).
            </Typography>
          </>
        )}
      </Paper>
    </Box>
  )
}
