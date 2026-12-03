import { Box } from '@mui/material'
import type { Priority } from '@/shared/api/types'

/** Names from triage_level in database v1.3. */
export const priorityLabel: Record<Priority, string> = {
  P1: 'Nguy kịch',
  P2: 'Khẩn cấp',
  P3: 'Cần xe, không khẩn',
  P4: 'Tư vấn',
}

const key = (p: Priority) => p.toLowerCase() as 'p1' | 'p2' | 'p3' | 'p4'

/** Priority as bold coloured words ("Nguy kịch"), without a code or a filled background. */
export function PriorityChip({ level }: { level: Priority }) {
  return (
    <Box
      component="span"
      sx={(t) => ({
        color: t.palette.priority[key(level)].main,
        fontSize: 12.5,
        fontWeight: 700,
        lineHeight: '20px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        verticalAlign: 'middle',
      })}
    >
      {priorityLabel[level]}
    </Box>
  )
}
