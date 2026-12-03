import { Fragment, type ReactNode } from 'react'
import { Box, Typography } from '@mui/material'

export type FieldItem = { label: string; value: ReactNode | string[] }

/**
 * "Địa chỉ: 125 Lý Thường Kiệt": bold label and its value on one row; long values wrap under the
 * value. An array value is written one item per line. `stack` puts the value under the label, for
 * narrow (phone) screens.
 */
export function Fields({ items, stack }: { items: FieldItem[]; stack?: boolean }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: stack ? 'minmax(0, 1fr)' : 'max-content minmax(0, 1fr)',
        columnGap: 1.5,
        rowGap: stack ? 0.25 : 1,
      }}
    >
      {items.map((it) => (
        <Fragment key={it.label}>
          <Typography variant="body2" sx={{ fontWeight: 700, mt: stack ? 1 : 0 }}>
            {it.label}:
          </Typography>
          <Typography variant="body2" component="div">
            {Array.isArray(it.value)
              ? it.value.length
                ? it.value.map((l) => <div key={l}>{l}</div>)
                : '—'
              : it.value}
          </Typography>
        </Fragment>
      ))}
    </Box>
  )
}
