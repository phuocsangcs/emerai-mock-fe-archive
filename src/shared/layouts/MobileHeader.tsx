import type { ReactNode } from 'react'
import { Box, IconButton, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router'
import { Icon } from '@/shared/ui/Icon'

type Props = { title: ReactNode; subtitle?: ReactNode; back?: string | true; actions?: ReactNode }

/** M3 top app bar of the crew screens: optional back arrow, title, subtitle, actions. */
export function MobileHeader({ title, subtitle, back, actions }: Props) {
  const navigate = useNavigate()
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', px: 1, pt: 1.5, pb: 1, position: 'sticky', top: 0, bgcolor: 'background.default', zIndex: 2 }}>
      {back ? (
        <IconButton aria-label="Quay lại" onClick={() => (back === true ? navigate(-1) : navigate(back))}>
          <Icon name="arrow_back" size={24} />
        </IconButton>
      ) : (
        <Box sx={{ width: 8 }} />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 22, lineHeight: '28px' }} noWrap>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary" component="div" noWrap>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions}
    </Stack>
  )
}
