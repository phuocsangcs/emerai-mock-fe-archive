import type { ReactNode } from 'react'
import { Box } from '@mui/material'
import { LoginSlides } from './LoginSlides'

/** P-01 / P-02 frame: photo slides on the left, form on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
      }}
    >
      <LoginSlides />
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 2,
          bgcolor: 'background.default',
        }}
      >
        {children}
      </Box>
    </Box>
  )
}
