import { useEffect, useState } from 'react'
import { Box, Button, ButtonBase, CircularProgress, IconButton, Paper, Stack, TextField, Typography } from '@mui/material'
import type { HospitalLoad } from '@/shared/api/types'
import { timeOf } from '@/shared/lib/format'
import { LOAD } from '@/shared/lib/labels'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useReport, useStatus } from '../api'

const LOADS: [HospitalLoad, string, string][] = [
  ['NORMAL', 'Bình thường', '#2E6B30'],
  ['BUSY', 'Đông', '#964A00'],
  ['OVERLOADED', 'Quá tải', '#B3261E'],
  ['SUSPENDED', 'Tạm ngưng nhận', '#2E3036'],
]
const GROUP_ICON = { BED: 'bed', ROOM: 'meeting_room', EQUIPMENT: 'monitor_heart' } as const

/** H-02: the hospital reports its load and free capacity; dispatchers and crews see it at once. */
export function StatusPage() {
  const { data } = useStatus()
  const report = useReport()
  const [load, setLoad] = useState<HospitalLoad>('NORMAL')
  const [avail, setAvail] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const reset = () => {
    if (!data) return
    setLoad(data.latest?.load ?? 'NORMAL')
    setAvail(Object.fromEntries(data.facilities.filter((f) => f.state === 'IN_USE').map((f) => [f.id, data.latest?.available[f.id] ?? f.total])))
    setNote(data.latest?.note ?? '')
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reset, [data?.latest?.id])
  if (!data) return <CircularProgress />
  const active = data.facilities.filter((f) => f.state === 'IN_USE')
  const dirty = !data.latest || data.latest.load !== load || active.some((f) => (data.latest!.available[f.id] ?? f.total) !== avail[f.id]) || (data.latest.note ?? '') !== note
  const preview = active.filter((f) => f.forRecommendation).slice(0, 3).map((f) => `${f.short} ${avail[f.id] ?? '?'}/${f.total}`).join(' · ')
  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'flex-start', mb: 2 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="h5" component="h1">
            Tình trạng tiếp nhận
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Thông tin này hiển thị ngay cho Điều phối viên và kíp xe để gợi ý bệnh viện (FR 6.6, 6.9)
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: data.hospital.stale ? 'warning.main' : 'text.secondary' }}>
          <Icon name="history" size={16} />
          <Typography variant="caption">
            Cập nhật {timeOf(data.latest?.at)} · {data.latest?.by}
            {data.hospital.stale ? ' · đã quá 15 phút' : ''}
          </Typography>
        </Stack>
      </Stack>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <SectionCard title="Mức quá tải khoa Cấp cứu">
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', border: 1, borderColor: 'outline.main', borderRadius: 1, overflow: 'hidden' }}>
              {LOADS.map(([k, label, color], i) => {
                const on = load === k
                return (
                  <ButtonBase key={k} onClick={() => setLoad(k)} aria-pressed={on} sx={{ height: 40, gap: 1, borderLeft: i ? 1 : 0, borderColor: 'outline.main', bgcolor: on ? (k === 'NORMAL' ? 'status.available.container' : k === 'BUSY' ? 'status.transporting.container' : k === 'OVERLOADED' ? 'container.error' : 'surface.highest') : 'transparent', fontSize: 13, fontWeight: 500 }}>
                    {on ? <Icon name="check" size={16} /> : <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />}
                    {label}
                  </ButtonBase>
                )
              })}
            </Box>
            <TextField label="Ghi chú cho điều phối (tuỳ chọn)" value={note} onChange={(e) => setNote(e.target.value)} sx={{ mt: 1.5 }} fullWidth size="medium" placeholder="Ưu tiên ca tim mạch; chấn thương nặng chuyển BV khác…" />
          </SectionCard>
          <SectionCard title="Trang thiết bị & giường" meta="Còn trống / tổng · tổng lấy từ Danh mục" flush>
            {active.map((f) => {
              const v = avail[f.id] ?? 0
              return (
                <Stack key={f.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, py: 1.25, borderTop: 1, borderColor: 'surface.high' }}>
                  <Icon name={GROUP_ICON[f.group]} size={20} color={v === 0 ? '#B3261E' : '#2A5EA8'} />
                  <Typography sx={{ flex: 1, fontSize: 14 }}>{f.name}</Typography>
                  {v === 0 && <StatusChip label="Hết" tone="error" />}
                  <Stack direction="row" sx={{ alignItems: 'center', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                    <IconButton size="small" aria-label={`Giảm ${f.name}`} disabled={v <= 0} onClick={() => setAvail((a) => ({ ...a, [f.id]: v - 1 }))}>
                      <Icon name="remove" size={18} />
                    </IconButton>
                    <Typography sx={{ width: 64, textAlign: 'center', fontSize: 14, color: v === 0 ? 'error.main' : 'text.primary' }}>
                      {v} / {f.total}
                    </Typography>
                    <IconButton size="small" aria-label={`Tăng ${f.name}`} disabled={v >= f.total} onClick={() => setAvail((a) => ({ ...a, [f.id]: v + 1 }))}>
                      <Icon name="add" size={18} />
                    </IconButton>
                  </Stack>
                </Stack>
              )
            })}
          </SectionCard>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button variant="outlined" disabled={!dirty} onClick={reset}>
              Huỷ thay đổi
            </Button>
            <Button variant="contained" startIcon={<Icon name="send" size={18} />} disabled={report.isPending} onClick={() => report.mutate({ load, available: avail, note })}>
              {dirty ? 'Lưu & phát cập nhật' : 'Xác nhận không đổi'}
            </Button>
          </Stack>
        </Stack>
        <Stack spacing={2}>
          <Paper sx={{ p: 2, bgcolor: 'surface.low' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
              Điều phối viên đang thấy
            </Typography>
            <Paper sx={{ p: 1.5 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Icon name="local_hospital" size={18} color="#006A60" />
                <Typography variant="body2" sx={{ flex: 1, fontWeight: 500 }}>
                  {data.hospital.name}
                </Typography>
                <StatusChip label={LOAD[load].short} tone={LOAD[load].tone} />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {preview}
              </Typography>
            </Paper>
          </Paper>
          <SectionCard title="Lịch sử cập nhật">
            <Stack spacing={1.25}>
              {data.history.slice(0, 6).map((r) => (
                <Stack key={r.id} direction="row" spacing={1.25}>
                  <Typography variant="caption" sx={{ color: 'primary.main', width: 36 }}>
                    {timeOf(r.at)}
                  </Typography>
                  <Box>
                    <Typography variant="body2">{r.change}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {r.by}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          </SectionCard>
          <Notice tone="caution">Nếu không cập nhật quá 15 phút, thông tin sẽ được đánh dấu “có thể đã cũ” với điều phối viên.</Notice>
        </Stack>
      </Box>
    </>
  )
}
