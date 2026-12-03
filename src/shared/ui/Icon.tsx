import { Box, type SxProps, type Theme } from '@mui/material'

type Props = {
  /** Material Symbols name, e.g. "local_hospital" (same names as the Figma icons). */
  name: string
  size?: number
  filled?: boolean
  color?: string
  sx?: SxProps<Theme>
}

/** Material Symbols Outlined glyph. Inherits the text colour unless `color` is set. */
export function Icon({ name, size = 20, filled, color, sx }: Props) {
  return (
    <Box
      component="span"
      aria-hidden
      className="material-symbols-outlined"
      sx={[
        {
          fontSize: size,
          width: size,
          height: size,
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          userSelect: 'none',
          color,
          fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${Math.min(48, Math.max(20, size))}`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {name}
    </Box>
  )
}
