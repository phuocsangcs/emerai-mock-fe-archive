import { Box, type SxProps, type Theme } from '@mui/material'
import { Icon } from './Icon'
import { toneColors, type Tone } from './tones'

type Props = {
  label: string
  tone?: Tone
  /** Leading coloured dot, as on unit and incident statuses. */
  dot?: boolean
  icon?: string
  size?: 'small' | 'medium'
  sx?: SxProps<Theme>
}

/** Small tonal label: "Sẵn sàng", "Quá tải", "Đã đóng"... */
export function StatusChip({ label, tone = 'neutral', dot, icon, size = 'small', sx }: Props) {
  return (
    <Box
      component="span"
      sx={[
        (theme) => {
          const c = toneColors(theme, tone)
          return {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
            px: 1,
            height: size === 'small' ? 22 : 26,
            borderRadius: 1,
            bgcolor: c.bg,
            color: c.fg,
            fontSize: size === 'small' ? 11.5 : 12.5,
            fontWeight: 500,
            lineHeight: 1,
            whiteSpace: 'nowrap',
            verticalAlign: 'middle',
          }
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {dot && <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }} />}
      {icon && <Icon name={icon} size={14} />}
      {label}
    </Box>
  )
}
