import type { ReactNode } from 'react'
import { Box, Paper, Stack, Typography, type SxProps, type Theme } from '@mui/material'

type Props = {
  title?: ReactNode
  /** Small text or actions on the right of the title ("cập nhật 4 giây trước"). */
  meta?: ReactNode
  children: ReactNode
  /** Removes inner padding, e.g. for a table or map that touches the edges. */
  flush?: boolean
  sx?: SxProps<Theme>
}

/** White card with a title row, used for every panel on desktop pages. */
export function SectionCard({ title, meta, children, flush, sx }: Props) {
  return (
    <Paper sx={[{ p: flush ? 0 : 2, display: 'flex', flexDirection: 'column', minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {(title || meta) && (
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mb: 1.5, ...(flush && { px: 2, pt: 2 }) }}>
          <Typography variant="subtitle2" component="h2" sx={{ flex: 1, fontWeight: 500 }}>
            {title}
          </Typography>
          {typeof meta === 'string' ? (
            <Typography variant="caption" color="text.secondary">
              {meta}
            </Typography>
          ) : (
            meta
          )}
        </Stack>
      )}
      <Box sx={{ minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column' }}>{children}</Box>
    </Paper>
  )
}
