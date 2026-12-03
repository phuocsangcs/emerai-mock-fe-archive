import type { ReactNode } from 'react'
import { Box, Stack, Typography, type SxProps, type Theme } from '@mui/material'
import { Icon } from './Icon'
import { toneColors, type Tone } from './tones'

type Props = {
  children: ReactNode
  tone?: Tone | 'primary'
  icon?: string
  action?: ReactNode
  sx?: SxProps<Theme>
}

const defaultIcon: Partial<Record<Props['tone'] & string, string>> = {
  ai: 'wand_stars',
  error: 'error',
  warning: 'warning',
  caution: 'warning',
  success: 'check_circle',
  primary: 'info',
  info: 'info',
}

/** Inline banner: AI hints (purple), warnings, info notes at the bottom of pages. */
export function Notice({ children, tone = 'primary', icon, action, sx }: Props) {
  return (
    <Stack
      direction="row"
      spacing={1.25}
      sx={[
        (t) => {
          const c = tone === 'primary' ? { fg: t.palette.container.onPrimary, bg: t.palette.container.primary } : toneColors(t, tone)
          return {
            alignItems: 'center',
            px: 1.5,
            py: 1.1,
            borderRadius: 1,
            bgcolor: c.bg,
            color: c.fg,
            ...(tone === 'ai' && { border: 1, borderColor: t.palette.ai.main + '33', color: t.palette.ai.onContainer }),
          }
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ display: 'flex', color: tone === 'ai' ? 'ai.main' : 'inherit' }}>
        <Icon name={icon ?? defaultIcon[tone] ?? 'info'} size={18} />
      </Box>
      <Typography variant="body2" component="div" sx={{ flex: 1, minWidth: 0 }}>
        {children}
      </Typography>
      {action}
    </Stack>
  )
}
