import type { ReactNode } from 'react'
import { Box, IconButton, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { Icon } from './Icon'

type Props = {
  title: ReactNode
  subtitle?: ReactNode
  /** Shows a round back button. A string is a path; `true` goes back in history. */
  back?: string | true
  /** Shown right after the title (priority, status...). */
  badges?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, back, badges, actions }: Props) {
  const navigate = useNavigate()
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 2.5, minHeight: 48 }}>
      {back && (
        <IconButton
          aria-label="Quay lại"
          onClick={() => (back === true ? navigate(-1) : navigate(back))}
          sx={{ border: 1, borderColor: 'divider', width: 40, height: 40 }}
        >
          <Icon name="arrow_back" />
        </IconButton>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
          {badges}
          <Typography variant="h5" component="h1" sx={{ lineHeight: '32px' }}>
            {title}
          </Typography>
        </Stack>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexShrink: 0 }}>
          {actions}
        </Stack>
      )}
    </Stack>
  )
}
