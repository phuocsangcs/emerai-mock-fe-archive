import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { api, errorMessage, USE_MOCK } from '@/shared/api/http'
import { Icon } from '@/shared/ui/Icon'
import { useAuth } from '../useAuth'
import { homeOf, roleLabel, type Role } from '../roles'
import { AuthLayout } from './AuthLayout'

type DemoAccount = { username: string; name: string; role: Role; password: string; status: string }

export function LoginPage() {
  const { user, login, signOutReason } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const demo = useQuery({
    queryKey: ['demo-accounts'],
    queryFn: () => api.get<DemoAccount[]>('/auth/demo-accounts'),
    enabled: USE_MOCK,
  })

  if (user) return <Navigate to={homeOf[user.role]} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!username || !password) return setError('Nhập tên đăng nhập và mật khẩu.')
    setBusy(true)
    setError(null)
    try {
      const u = await login(username, password)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from && from !== '/' ? from : homeOf[u.role], { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  const passwordError = !!error && error.startsWith('Mật khẩu')

  return (
    <AuthLayout>
      <Stack spacing={2} sx={{ width: '100%', maxWidth: 400 }}>
        <Paper
          variant="elevation"
          elevation={2}
          component="form"
          onSubmit={submit}
          sx={{ p: 3 }}
          noValidate
        >
          <Stack spacing={2.25}>
            <div>
              <Typography variant="h6" component="h1" sx={{ fontSize: 22 }}>
                Đăng nhập
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Sử dụng tài khoản do Quản trị viên CNTT cấp.
              </Typography>
            </div>
            {(error || signOutReason) && (
              <Alert
                severity={error ? 'error' : 'info'}
                icon={<Icon name={error ? 'error' : 'info'} />}
                sx={{ bgcolor: error ? 'container.error' : undefined }}
              >
                {error ?? signOutReason}
              </Alert>
            )}
            <TextField
              label="Tên đăng nhập"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              size="medium"
              autoFocus
            />
            <TextField
              label="Mật khẩu"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              size="medium"
              error={passwordError}
            />
            <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                  />
                }
                label={<Typography variant="body2">Ghi nhớ đăng nhập</Typography>}
              />
              <Link
                component={RouterLink}
                to="/forgot-password"
                variant="body2"
                sx={{ fontWeight: 500 }}
              >
                Quên mật khẩu?
              </Link>
            </Stack>
            <Button type="submit" variant="contained" size="large" disabled={busy}>
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </Button>
          </Stack>
        </Paper>
        {USE_MOCK && demo.data && (
          <Paper sx={{ p: 2, bgcolor: 'surface.low' }}>
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
              Tài khoản demo (mock backend) · mật khẩu <b>{demo.data[0]?.password}</b> · bấm để điền
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {demo.data.map((a) => (
                <Chip
                  key={a.username}
                  size="small"
                  variant="outlined"
                  label={`${roleLabel[a.role]} · ${a.name}`}
                  onClick={() => {
                    setUsername(a.username)
                    setPassword(a.password)
                    setError(null)
                  }}
                  sx={{ bgcolor: '#fff' }}
                />
              ))}
            </Box>
          </Paper>
        )}
      </Stack>
    </AuthLayout>
  )
}
