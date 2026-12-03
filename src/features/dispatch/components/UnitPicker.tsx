import { Box, ButtonBase, Stack, Tooltip, Typography } from '@mui/material'
import type { UnitOption } from '@/shared/api/views'
import { km } from '@/shared/lib/format'
import { AMBULANCE_TYPE } from '@/shared/lib/labels'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'

/** Eligible units ranked by travel time to the scene; several can be picked. */
export function UnitPicker({
  options,
  selected,
  onToggle,
  limit = 5,
}: {
  options: UnitOption[] | undefined
  selected: string[]
  onToggle: (unitId: string) => void
  limit?: number
}) {
  if (options?.length === 0)
    return <Notice tone="error">Không còn đơn vị sẵn sàng trong ca. Ca chờ xe trống.</Notice>
  return (
    <Stack spacing={1}>
      {options?.slice(0, limit).map((o) => {
        const on = selected.includes(o.unitId)
        return (
          <ButtonBase
            key={o.unitId}
            onClick={() => onToggle(o.unitId)}
            aria-pressed={on}
            sx={{
              textAlign: 'left',
              p: 1.25,
              borderRadius: 1,
              border: 1,
              bgcolor: 'background.paper',
              borderColor: on ? 'primary.main' : 'surface.highest',
              boxShadow: on ? (t) => `inset 0 0 0 1px ${t.palette.primary.main}` : 'none',
              gap: 1.25,
              justifyContent: 'flex-start',
            }}
          >
            <Icon
              name={on ? 'check_box' : 'check_box_outline_blank'}
              color={on ? '#2A5EA8' : '#74777F'}
            />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {o.code}
                </Typography>
                {o.recommended && (
                  <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 500 }}>
                    Gần nhất
                  </Typography>
                )}
              </Stack>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {AMBULANCE_TYPE[o.type]} · {o.stationName} · {km(o.distanceKm)}
              </Typography>
            </Box>
            <Tooltip title="Thời gian dự kiến đến hiện trường">
              <Typography sx={{ fontSize: 15, fontWeight: 500, whiteSpace: 'nowrap' }}>
                {o.etaMinutes} phút
              </Typography>
            </Tooltip>
          </ButtonBase>
        )
      })}
    </Stack>
  )
}
