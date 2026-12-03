import { useState } from 'react'
import { Box, Button, ButtonBase, CircularProgress, FormControlLabel, IconButton, Paper, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import type { Facility } from '@/shared/api/types'
import { dateOf, dayMonthOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useFacilities, useSaveFacility } from '../api'

const GROUP: Record<Facility['group'], string> = { BED: 'Giường', ROOM: 'Phòng', EQUIPMENT: 'Thiết bị' }
const STATE: Record<Facility['state'], { label: string; tone: 'success' | 'caution' | 'neutral' }> = { IN_USE: { label: 'Đang sử dụng', tone: 'success' }, PAUSED: { label: 'Tạm ngưng', tone: 'caution' }, RETIRED: { label: 'Ngưng sử dụng', tone: 'neutral' } }
const SPECIALTIES = ['Hồi sức', 'Chấn thương', 'Tim mạch', 'Đột quỵ', 'Ngoại TK', 'Nhi', 'Sản']

function Editor({ f, onClose }: { f: Partial<Facility>; onClose: () => void }) {
  const [v, setV] = useState<Partial<Facility>>({ group: 'EQUIPMENT', total: 1, state: 'IN_USE', specialties: [], ...f })
  const save = useSaveFacility(onClose)
  const toggle = (s: string) => setV((x) => ({ ...x, specialties: x.specialties?.includes(s) ? x.specialties.filter((y) => y !== s) : [...(x.specialties ?? []), s] }))
  return (
    <Paper variant="elevation" elevation={2} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, alignSelf: 'stretch' }}>
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          {f.id ? `Sửa hạng mục · ${f.name}` : 'Thêm hạng mục'}
        </Typography>
        <IconButton aria-label="Đóng" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </Stack>
      <TextField label="Tên hạng mục" value={v.name ?? ''} onChange={(e) => setV({ ...v, name: e.target.value })} size="medium" />
      <TextField label="Tổng số" type="number" value={v.total ?? 1} onChange={(e) => setV({ ...v, total: Number(e.target.value) })} size="medium" />
      <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
        Nhóm
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: 1, borderColor: 'outline.main', borderRadius: 1, overflow: 'hidden' }}>
        {(['EQUIPMENT', 'BED'] as const).map((g, i) => {
          const on = g === 'BED' ? v.group !== 'EQUIPMENT' : v.group === 'EQUIPMENT'
          return (
            <ButtonBase key={g} onClick={() => setV({ ...v, group: g })} sx={{ height: 36, gap: 0.75, borderLeft: i ? 1 : 0, borderColor: 'outline.main', bgcolor: on ? 'container.secondary' : 'transparent', fontSize: 13, fontWeight: 500 }}>
              {on && <Icon name="check" size={16} />}
              {g === 'EQUIPMENT' ? 'Thiết bị' : 'Giường / phòng'}
            </ButtonBase>
          )
        })}
      </Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
        Chuyên khoa cần đến hạng mục này
      </Typography>
      <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
        {SPECIALTIES.map((s) => {
          const on = v.specialties?.some((x) => x.startsWith(s))
          return (
            <ButtonBase key={s} onClick={() => toggle(s)} sx={{ height: 30, px: 1.25, gap: 0.5, borderRadius: 1, border: 1, borderColor: on ? 'transparent' : 'divider', bgcolor: on ? 'container.secondary' : 'transparent', fontSize: 13 }}>
              {on && <Icon name="check" size={14} />}
              {s}
            </ButtonBase>
          )
        })}
      </Stack>
      <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
        Trạng thái
      </Typography>
      <RadioGroup value={v.state} onChange={(e) => setV({ ...v, state: e.target.value as Facility['state'] })}>
        <FormControlLabel value="IN_USE" control={<Radio />} label="Đang sử dụng · dùng để đề xuất" />
        <FormControlLabel value="PAUSED" control={<Radio />} label="Tạm ngưng (bảo trì)" />
        <FormControlLabel value="RETIRED" control={<Radio />} label="Ngưng sử dụng" />
      </RadioGroup>
      <Box sx={{ flex: 1 }} />
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button variant="outlined" onClick={onClose}>
          Huỷ
        </Button>
        <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={!v.name?.trim() || !v.total || save.isPending} onClick={() => save.mutate(v)}>
          Lưu thay đổi
        </Button>
      </Stack>
    </Paper>
  )
}

/** H-03: the hospital's catalogue of beds, rooms and equipment (totals used as upper bounds on H-02). */
export function FacilitiesPage() {
  const { data = [], isLoading } = useFacilities()
  const [f, setF] = useState<'all' | 'in' | 'off'>('all')
  const [edit, setEdit] = useState<Partial<Facility> | null>(null)
  const rows = data.filter((x) => f === 'all' || (f === 'in' ? x.state === 'IN_USE' : x.state !== 'IN_USE'))
  const today = dateOf(new Date().toISOString())
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: edit ? 'minmax(0, 1fr) 320px' : '1fr', gap: 2, flex: 1, alignItems: 'start' }}>
      <Box>
        <PageHeader
          title="Danh mục thiết bị & giường"
          subtitle={`${data.length} hạng mục · tổng số dùng làm giới hạn trên trang Tình trạng`}
          actions={
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => setEdit({})}>
              Thêm hạng mục
            </Button>
          }
        />
        <Box sx={{ mb: 2 }}>
          <FilterChips
            value={f}
            onChange={setF}
            options={[
              { key: 'all', label: 'Tất cả', count: data.length },
              { key: 'in', label: 'Đang sử dụng', count: data.filter((x) => x.state === 'IN_USE').length },
              { key: 'off', label: 'Tạm ngưng / ngưng', count: data.filter((x) => x.state !== 'IN_USE').length },
            ]}
          />
        </Box>
        {isLoading ? (
          <CircularProgress />
        ) : (
          <DataTable
            rows={rows}
            rowKey={(x) => x.id}
            onRowClick={(x) => setEdit(x)}
            selected={(x) => x.id === edit?.id}
            columns={[
              { key: 'n', header: 'Hạng mục', strong: true, render: (x) => x.name },
              { key: 'g', header: 'Nhóm', render: (x) => GROUP[x.group], width: 90 },
              { key: 't', header: 'Tổng số', render: (x) => x.total, width: 80 },
              { key: 'r', header: 'Dùng để đề xuất', render: (x) => <StatusChip label={x.forRecommendation ? 'Có' : 'Không'} tone={x.forRecommendation ? 'success' : 'neutral'} />, width: 130 },
              { key: 's', header: 'Trạng thái', render: (x) => <StatusChip label={STATE[x.state].label} tone={STATE[x.state].tone} />, width: 130 },
              { key: 'u', header: 'Cập nhật', render: (x) => `${dateOf(x.updatedAt) === today ? 'Hôm nay' : dayMonthOf(x.updatedAt)} · ${x.updatedBy}`, width: 190 },
            ]}
          />
        )}
        <Notice sx={{ mt: 2 }}>Số còn trống vẫn cập nhật ở trang Tình trạng. Hạng mục ngưng sử dụng được giữ lại để không mất lịch sử; chỉ hạng mục “dùng để đề xuất” được xét khi gợi ý bệnh viện (FR 6.1).</Notice>
      </Box>
      {edit && <Editor key={edit.id ?? 'new'} f={edit} onClose={() => setEdit(null)} />}
    </Box>
  )
}
