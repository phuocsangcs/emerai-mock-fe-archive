import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { Icon } from './Icon'

export type TimelineStep = {
  label: ReactNode
  detail?: ReactNode
  state: 'done' | 'current' | 'pending' | 'warning'
}

/** Vertical progress list ("Tiến trình"): green check when done, blue ring for the current step. */
export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <Stack>
      {steps.map((s, i) => {
        const last = i === steps.length - 1
        return (
          <Stack key={i} direction="row" spacing={1.5}>
            <Stack sx={{ alignItems: 'center' }}>
              <Box
                sx={(t) => ({
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  flexShrink: 0,
                  bgcolor:
                    s.state === 'done'
                      ? t.palette.status.available.main
                      : s.state === 'current'
                        ? t.palette.primary.main
                        : s.state === 'warning'
                          ? t.palette.status.transporting.main
                          : t.palette.surface.highest,
                })}
              >
                {s.state === 'done' && <Icon name="check" size={14} />}
                {s.state === 'current' && <Icon name="radio_button_checked" size={14} />}
                {s.state === 'warning' && <Icon name="priority_high" size={14} />}
              </Box>
              {!last && <Box sx={{ width: 2, flex: 1, minHeight: 20, bgcolor: 'surface.highest' }} />}
            </Stack>
            <Box sx={{ pb: last ? 0 : 2, minWidth: 0 }}>
              <Typography variant="body2" sx={{ color: s.state === 'pending' ? 'text.secondary' : 'text.primary' }}>
                {s.label}
              </Typography>
              {s.detail && (
                <Typography variant="caption" component="div" sx={{ color: s.state === 'current' ? 'primary.main' : 'text.secondary' }}>
                  {s.detail}
                </Typography>
              )}
            </Box>
          </Stack>
        )
      })}
    </Stack>
  )
}
