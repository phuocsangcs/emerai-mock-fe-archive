import { Box, ButtonBase, Checkbox, Divider, Paper, Stack, Typography } from '@mui/material'
import type { UnitStatus } from '@/shared/api/types'
import { Icon } from '@/shared/ui/Icon'
import { MapSymbol, type MapMarker } from '@/shared/ui/MapView'
import type { LayerKey, useMapLayers } from './layerState'

const ROWS: { key: LayerKey; label: string; kind: MapMarker['kind']; status?: UnitStatus }[] = [
  { key: 'incidents', label: 'Sự cố', kind: 'incident' },
  { key: 'available', label: 'Xe sẵn sàng', kind: 'unit', status: 'AVAILABLE' },
  { key: 'dispatched', label: 'Xe đang đến hiện trường', kind: 'unit', status: 'DISPATCHED' },
  { key: 'onScene', label: 'Xe tại hiện trường', kind: 'unit', status: 'ON_SCENE' },
  { key: 'transporting', label: 'Xe đang chuyển viện', kind: 'unit', status: 'TRANSPORTING' },
  { key: 'returning', label: 'Xe về trạm', kind: 'unit', status: 'RETURNING' },
  { key: 'hospitals', label: 'Bệnh viện', kind: 'hospital' },
]

/**
 * Legend that doubles as layer switches: one checkbox per layer with the exact map symbol, plus
 * select all / clear all. Collapses to one small button.
 */
export function MapLayers({
  layers,
  open,
  toggle,
  setAll,
  setOpen,
}: ReturnType<typeof useMapLayers>) {
  const shown = ROWS.filter((r) => layers[r.key]).length
  if (!open)
    return (
      <Paper elevation={1} sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 6 }}>
        <ButtonBase
          onClick={() => setOpen(true)}
          sx={{ height: 34, px: 1.25, gap: 0.75, borderRadius: 1, fontSize: 12.5, fontWeight: 500 }}
        >
          <Icon name="layers" size={18} />
          Chú giải và lớp
          <Typography component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
            · hiện {shown}/{ROWS.length}
          </Typography>
        </ButtonBase>
      </Paper>
    )
  return (
    <Paper
      elevation={1}
      sx={{ position: 'absolute', left: 12, bottom: 12, zIndex: 6, py: 0.75, width: 236 }}
    >
      <ButtonBase
        onClick={() => setOpen(false)}
        aria-label="Thu gọn chú giải"
        sx={{ width: '100%', height: 30, pl: 1.5, pr: 1, gap: 1, justifyContent: 'flex-start' }}
      >
        <Typography sx={{ flex: 1, fontSize: 12.5, fontWeight: 500, textAlign: 'left' }}>
          Chú giải và lớp
        </Typography>
        <Icon name="expand_more" size={18} />
      </ButtonBase>
      <Stack direction="row" spacing={0.5} sx={{ px: 1, pb: 0.5 }}>
        <ButtonBase
          onClick={() => setAll(true)}
          disabled={shown === ROWS.length}
          sx={{
            px: 0.75,
            height: 24,
            borderRadius: 1,
            fontSize: 12,
            color: 'primary.main',
            fontWeight: 500,
            '&.Mui-disabled': { color: 'text.disabled' },
          }}
        >
          Chọn tất cả
        </ButtonBase>
        <ButtonBase
          onClick={() => setAll(false)}
          disabled={shown === 0}
          sx={{
            px: 0.75,
            height: 24,
            borderRadius: 1,
            fontSize: 12,
            color: 'primary.main',
            fontWeight: 500,
            '&.Mui-disabled': { color: 'text.disabled' },
          }}
        >
          Bỏ chọn tất cả
        </ButtonBase>
      </Stack>
      <Divider />
      {ROWS.map((r) => (
        <Box
          key={r.key}
          component="label"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            pl: 0.5,
            pr: 1.5,
            height: 30,
            cursor: 'pointer',
            '&:hover': { bgcolor: 'surface.low' },
          }}
        >
          <Checkbox
            size="small"
            checked={layers[r.key]}
            onChange={() => toggle(r.key)}
            sx={{ p: 0.5 }}
          />
          <MapSymbol kind={r.kind} status={r.status} size={18} />
          <Typography sx={{ flex: 1, fontSize: 12 }}>{r.label}</Typography>
        </Box>
      ))}
      <Divider sx={{ mt: 0.5 }} />
      <Stack spacing={0.5} sx={{ px: 1.5, pt: 0.75 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <MapSymbol kind="unit" status="FORCE_MAJEURE" size={18} />
          <Typography sx={{ fontSize: 12 }}>Xe báo bất khả kháng · luôn hiện</Typography>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 18, height: 3, borderRadius: 1, bgcolor: '#D35400' }} />
          <Typography sx={{ fontSize: 12 }}>Tuyến đường · chỉ khi chọn sự cố</Typography>
        </Stack>
      </Stack>
    </Paper>
  )
}
