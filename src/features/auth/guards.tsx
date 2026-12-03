import { Box, CircularProgress } from '@mui/material'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './useAuth'
import { homeOf, type Role } from './roles'

function Restoring() {
  return (
    <Box sx={{ height: '100dvh', display: 'grid', placeItems: 'center' }}>
      <CircularProgress />
    </Box>
  )
}

export function RequireAuth() {
  const { user, restoring } = useAuth()
  const location = useLocation()
  if (restoring) return <Restoring />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={homeOf[user.role]} replace />
  return <Outlet />
}

export function HomeRedirect() {
  const { user, restoring } = useAuth()
  if (restoring) return <Restoring />
  return <Navigate to={user ? homeOf[user.role] : '/login'} replace />
}
