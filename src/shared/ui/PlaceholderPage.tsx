import { Paper, Stack, Typography } from '@mui/material'
import { useLocation, useParams } from 'react-router'

// Temporary page for routes whose screen is not implemented yet.
export function PlaceholderPage({ title, screen }: { title: string; screen: string }) {
  const { pathname } = useLocation()
  const params = useParams()
  return (
    <Stack spacing={2}>
      <Typography variant="h5" sx={{ fontWeight: 500 }}>
        {title}
      </Typography>
      <Paper sx={{ p: 3, bgcolor: 'surface.low' }}>
        <Typography variant="body2" color="text.secondary">
          Màn hình {screen} trong Figma · chưa triển khai
        </Typography>
        <Typography variant="body2" sx={{ fontFamily: 'monospace', mt: 1 }}>
          {pathname}
        </Typography>
        {Object.keys(params).length > 0 && (
          <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
            {JSON.stringify(params)}
          </Typography>
        )}
      </Paper>
    </Stack>
  )
}
