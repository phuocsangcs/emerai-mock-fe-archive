import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, Button, ButtonBase, CircularProgress, FormControlLabel, IconButton, Paper, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import type { Ambulance, Readiness } from '@/shared/api/types'
import type { AmbulanceView } from '@/shared/api/views'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useAmbulances, useSaveAmbulance } from '../api'
import { AMBULANCE_TYPE } from '@/shared/lib/labels'

export const EQUIPMENT = ['Máy sốc điện', 'Máy thở', 'Monitor', 'Bình oxy', 'Cáng', 'Nẹp cố định', 'Máy hút đàm']
export const READINESS: Record<Readiness, { label: string; tone: 'success' | 'caution' | 'error' }> = { READY: { label: 'Sẵn sàng', tone: 'success' }, MAINTENANCE: { label: 'Bảo dưỡng', tone: 'caution' }, BROKEN: { label: 'Hỏng', tone: 'error' } }

export function Toggle({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, 1fr)`, border: 1, borderColor: 'outline.main', borderRadius: 1, overflow: 'hidden' }}>
      {options.map((o, i) => (
        <ButtonBase key={o.key} onClick={() => onChange(o.key)} aria-pressed={value === o.key} sx={{ height: 36, gap: 0.5, borderLeft: i ? 1 : 0, borderColor: 'outline.main', bgcolor: value === o.key ? 'container.secondary' : 'transparent', fontSize: 13, fontWeight: 500 }}>
          {value === o.key && <Icon name="check" size={16} />}
          {o.label}
        </ButtonBase>
      ))}
    </Box>
  )
}

export function ChipPicker({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
      {options.map((s) => {
        const on = value.includes(s)
        return (
          <ButtonBase key={s} onClick={() => onChange(on ? value.filter((x) => x !== s) : [...value, s])} sx={{ height: 30, px: 1.25, gap: 0.5, borderRadius: 1, border: 1, borderColor: on ? 'transparent' : 'divider', bgcolor: on ? 'container.secondary' : 'transparent', fontSize: 13 }}>
            {on && <Icon name="check" size={14} />}
            {s}
          </ButtonBase>
        )
      })}
    </Stack>
  )
}

function Editor({ a, onClose }: { a: AmbulanceView; onClose: () => void }) {
  const [v, setV] = useState<Partial<Ambulance>>({ type: a.type, equipment: a.equipment, readiness: a.readiness })
  const save = useSaveAmbulance(onClose)
  return (
    <Paper variant="elevation" elevation={2} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          Sửa xe {a.plate}
        </Typography>
        <IconButton aria-label="Đóng" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </Stack>
      <Typography variant="subtitle2">Loại xe</Typography>
      <Toggle options={[{ key: 'ALS', label: AMBULANCE_TYPE.ALS }, { key: 'BLS', label: AMBULANCE_TYPE.BLS }]} value={v.type!} onChange={(k) => setV({ ...v, type: k as Ambulance['type'] })} />
      <Typography variant="subtitle2">Trang bị</Typography>
      <ChipPicker options={EQUIPMENT} value={v.equipment ?? []} onChange={(equipment) => setV({ ...v, equipment })} />
      <Typography variant="subtitle2">Tình trạng vận hành</Typography>
      <RadioGroup value={v.readiness} onChange={(e) => setV({ ...v, readiness: e.target.value as Readiness })}>
        <FormControlLabel value="READY" control={<Radio />} label="Sẵn sàng" />
        <FormControlLabel value="MAINTENANCE" control={<Radio />} label="Bảo dưỡng định kỳ" />
        <FormControlLabel value="BROKEN" control={<Radio />} label="Hỏng – ngưng hoạt động" />
      </RadioGroup>
      {v.readiness !== 'READY' && a.unitCode && <Notice tone="caution">Xe đang ghép trong đơn vị {a.unitCode}: đơn vị sẽ tự gỡ ghép và không được xếp ca.</Notice>}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button variant="outlined" onClick={onClose}>
          Huỷ
        </Button>
        <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={save.isPending} onClick={() => save.mutate({ id: a.id, ...v })}>
          Lưu thay đổi
        </Button>
      </Stack>
    </Paper>
  )
}

/** ST-01: the station's ambulances, equipment and operational readiness. */
export function AmbulancesPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useAmbulances()
  const [edit, setEdit] = useState<AmbulanceView | null>(null)
  const [adding, setAdding] = useState(false)
  const [nv, setNv] = useState({ plate: '', model: '', type: 'ALS' })
  const add = useSaveAmbulance(() => setAdding(false))
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: edit ? 'minmax(0, 1fr) 320px' : '1fr', gap: 2, alignItems: 'start' }}>
      <Box>
        <PageHeader
          title="Xe cứu thương của trạm"
          subtitle={`${data.length} xe · ${data.filter((a) => a.readiness === 'READY').length} sẵn sàng · ${data.filter((a) => a.readiness !== 'READY').length} bảo dưỡng`}
          actions={
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => setAdding(true)}>
              Thêm xe
            </Button>
          }
        />
        {isLoading ? (
          <CircularProgress />
        ) : (
          <DataTable
            rows={data}
            rowKey={(a) => a.id}
            onRowClick={(a) => navigate(`/station/ambulances/${a.id}`)}
            selected={(a) => a.id === edit?.id}
            columns={[
              { key: 'p', header: 'Biển số', strong: true, render: (a) => a.plate, width: 120 },
              { key: 't', header: 'Loại', render: (a) => AMBULANCE_TYPE[a.type], width: 140 },
              { key: 'e', header: 'Trang bị', render: (a) => <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>{a.equipment.slice(0, 3).map((x) => <StatusChip key={x} label={x} />)}</Stack> },
              { key: 'r', header: 'Sẵn sàng', render: (a) => <StatusChip label={READINESS[a.readiness].label} tone={READINESS[a.readiness].tone} />, width: 110 },
              { key: 'u', header: 'Đơn vị', render: (a) => (a.unitCode ? `${a.unitCode} · ${a.crewName}` : '—'), width: 130 },
              {
                key: 'act',
                header: '',
                width: 60,
                render: (a) => (
                  <IconButton
                    aria-label={`Sửa ${a.plate}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setEdit(a)
                    }}
                  >
                    <Icon name="edit" />
                  </IconButton>
                ),
              },
            ]}
          />
        )}
        <Notice sx={{ mt: 2 }}>Trạng thái “Bảo dưỡng” loại xe khỏi danh sách đề xuất của Điều phối viên ngay lập tức.</Notice>
      </Box>
      {edit && <Editor key={edit.id} a={edit} onClose={() => setEdit(null)} />}
      <AppDialog open={adding} onClose={() => setAdding(false)} icon="ambulance" title="Thêm xe cứu thương" confirmLabel="Thêm xe" confirmDisabled={!nv.plate} busy={add.isPending} onConfirm={() => add.mutate({ plate: nv.plate, model: nv.model, type: nv.type as Ambulance['type'], equipment: nv.type === 'ALS' ? EQUIPMENT.slice(0, 5) : ['Bình oxy', 'Cáng'] })}>
        <TextField label="Biển số" placeholder="51B-024.17" value={nv.plate} onChange={(e) => setNv({ ...nv, plate: e.target.value })} />
        <TextField label="Mẫu xe" placeholder="Ford Transit 2024" value={nv.model} onChange={(e) => setNv({ ...nv, model: e.target.value })} />
        <Toggle options={[{ key: 'ALS', label: AMBULANCE_TYPE.ALS }, { key: 'BLS', label: AMBULANCE_TYPE.BLS }]} value={nv.type} onChange={(type) => setNv({ ...nv, type })} />
      </AppDialog>
    </Box>
  )
}
