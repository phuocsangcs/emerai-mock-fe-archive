import { Box } from '@mui/material'
import type { Vitals } from '@/shared/api/types'
import { timeOf } from '@/shared/lib/format'
import { showVital, VITAL_FIELDS } from '@/shared/lib/vitals'
import { DataTable } from './DataTable'

/** Every recorded set, newest first; scrolls sideways on a phone. */
export function VitalsHistory({ log, inset = 2 }: { log: Vitals[]; inset?: number }) {
  return (
    <Box sx={{ mx: -inset, overflowX: 'auto' }}>
      <DataTable
        bare
        dense
        rows={log}
        rowKey={(v) => v.at}
        columns={[
          { key: 'at', header: 'Giờ', strong: true, nowrap: true, render: (v) => timeOf(v.at) },
          ...VITAL_FIELDS.map((f) => ({
            key: f.key,
            header: f.label,
            nowrap: true,
            align: 'right' as const,
            render: (v: Vitals) => (
              <Box
                component="span"
                sx={f.bad(v) ? { color: 'error.main', fontWeight: 700 } : undefined}
              >
                {showVital(f, v)}
              </Box>
            ),
          })),
          { key: 'by', header: 'Người ghi', nowrap: true, render: (v) => v.by ?? '—' },
        ]}
      />
    </Box>
  )
}
