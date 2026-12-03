import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'

export type InfoItem = { label: string; value: ReactNode; span?: number }

/** Label-over-value pairs in columns ("Hạng bệnh viện / Hạng I · Sở Y tế TP.HCM"). */
export function InfoGrid({ items, columns = 2 }: { items: InfoItem[]; columns?: number }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, columnGap: 3, rowGap: 1.5 }}>
      {items.map((it) => (
        <Box key={it.label} sx={{ gridColumn: it.span ? `span ${it.span}` : undefined, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div">
            {it.label}
          </Typography>
          <Typography variant="body1" component="div" sx={{ mt: 0.25 }}>
            {it.value ?? '—'}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

/** Label on the left, value on the right ("Tên đăng nhập ........ dieuphoi.ha"). */
export function InfoRows({ items }: { items: InfoItem[] }) {
  return (
    <Stack divider={<Box sx={{ borderTop: 1, borderColor: 'surface.high' }} />}>
      {items.map((it) => (
        <Stack key={it.label} direction="row" sx={{ py: 1.1, gap: 2, justifyContent: 'space-between' }}>
          <Typography variant="body2" color="text.secondary">
            {it.label}
          </Typography>
          <Typography variant="body2" component="div" sx={{ textAlign: 'right' }}>
            {it.value ?? '—'}
          </Typography>
        </Stack>
      ))}
    </Stack>
  )
}
