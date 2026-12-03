import { Link as RouterLink } from 'react-router'
import { Button, Paper, Stack, Typography } from '@mui/material'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { AuthLayout } from './AuthLayout'

const steps = [
  'Quản trị viên xác minh danh tính (gọi lại số đã đăng ký)',
  'Quản trị viên đặt lại, bạn nhận mật khẩu tạm hiệu lực 24 giờ',
  'Đăng nhập và đổi mật khẩu ngay ở lần đầu',
]

/** P-02: there is no self-service reset; the IT Administrator verifies and resets. */
export function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <Paper variant="elevation" elevation={2} sx={{ p: 3, width: '100%', maxWidth: 420 }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h1" sx={{ fontSize: 22 }}>
            Quên mật khẩu?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            EmerAI không tự đặt lại mật khẩu qua email hay SMS. Hãy liên hệ Quản trị viên CNTT: quản trị viên xác minh bạn đúng là chủ tài khoản rồi mới đặt lại mật khẩu.
          </Typography>
          <Stack spacing={1.25}>
            {steps.map((s, i) => (
              <Stack key={s} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Typography sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: 'container.primary', color: 'container.onPrimary', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, flexShrink: 0 }}>{i + 1}</Typography>
                <Typography variant="body2">{s}</Typography>
              </Stack>
            ))}
          </Stack>
          <Notice tone="caution" icon="support_agent">
            Đường dây hỗ trợ CNTT: <b>028 3865 0115</b> (máy lẻ 2). Tài khoản bị khoá do nhập sai mật khẩu nhiều lần? Liên hệ cùng đường dây để được mở khoá.
          </Notice>
          <Button component={RouterLink} to="/login" variant="contained" startIcon={<Icon name="arrow_back" size={18} />}>
            Quay lại đăng nhập
          </Button>
        </Stack>
      </Paper>
    </AuthLayout>
  )
}
