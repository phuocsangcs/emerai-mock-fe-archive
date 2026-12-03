import type { ReactNode } from 'react'
import { Paper, Typography } from '@mui/material'

/** Small KPI tile: "Đơn vị sẵn sàng / 7/18 / 2 trạm hết đơn vị". */
export function StatCard({ label, value, hint, tone, width = 128 }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'error' | 'warning'; width?: number | string }) {
  return (
    <Paper variant="elevation" elevation={1} sx={{ px: 1.5, py: 1.25, width, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" component="div" noWrap>
        {label}
      </Typography>
      <Typography variant="h6" component="div" sx={{ fontSize: 22, color: tone ? `${tone}.main` : undefined }}>
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary" component="div" noWrap>
          {hint}
        </Typography>
      )}
    </Paper>
  )
}
