import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Box, FormControlLabel, IconButton, ListItemIcon, Menu, MenuItem, Radio, RadioGroup, TextField, Typography } from '@mui/material'
import { roleLabel, type Role } from '@/features/auth/roles'
import { useApi } from '@/shared/api/hooks'
import type { Hospital, Station } from '@/shared/api/types'
import type { AccountView } from '@/shared/api/views'
import { AppDialog } from '@/shared/ui/AppDialog'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { useAccountAction, useResetPassword, useUpdateUser } from '../api'

const VERIFY = ['Gọi lại số điện thoại đã đăng ký', 'Gặp trực tiếp, đối chiếu CCCD / thẻ nhân viên', 'Xác nhận qua trưởng đơn vị']

/** AD-04b: reset after verifying identity; shows the one-time temporary password. */
export function ResetPasswordDialog({ user, onClose }: { user: AccountView; onClose: () => void }) {
  const [by, setBy] = useState('')
  const reset = useResetPassword()
  const done = reset.data
  return (
    <AppDialog
      open
      onClose={onClose}
      icon="key"
      title={`Đặt lại mật khẩu cho ${user.name}`}
      description={`Chỉ đặt lại sau khi đã xác minh người yêu cầu đúng là chủ tài khoản ${user.username}.`}
      confirmLabel={done ? undefined : 'Đặt lại mật khẩu'}
      confirmDisabled={!by}
      busy={reset.isPending}
      onConfirm={() => reset.mutate({ id: user.id, verifiedBy: by })}
      cancelLabel={done ? 'Đóng' : 'Quay lại'}
      width={440}
    >
      {done ? (
        <Alert severity="success" icon={<Icon name="check_circle" />}>
          Mật khẩu tạm: <b style={{ fontFamily: 'monospace' }}>{done.tempPassword}</b> · hiệu lực {done.expiresInHours} giờ. Đọc cho người dùng qua kênh đã xác minh; hệ thống buộc đổi ở lần đăng nhập đầu.
        </Alert>
      ) : (
        <>
          <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
            Đã xác minh danh tính bằng
          </Typography>
          <RadioGroup value={by} onChange={(e) => setBy(e.target.value)}>
            {VERIFY.map((v) => (
              <FormControlLabel key={v} value={v} control={<Radio size="small" />} label={<Typography variant="body2">{v}</Typography>} />
            ))}
          </RadioGroup>
          <Notice tone="caution">Hệ thống tạo mật khẩu tạm hiệu lực 24 giờ và buộc đổi ở lần đăng nhập đầu; các phiên đang mở bị đăng xuất; thao tác được ghi nhật ký.</Notice>
        </>
      )}
    </AppDialog>
  )
}

export function RoleDialog({ user, onClose }: { user: AccountView; onClose: () => void }) {
  const [role, setRole] = useState<Role>(user.role)
  const [unitId, setUnitId] = useState(user.unitId ?? '')
  const stations = useApi<Station[]>(['a-stations'], '/admin/stations')
  const hospitals = useApi<Hospital[]>(['a-hospitals'], '/admin/hospitals')
  const update = useUpdateUser(onClose)
  const unitType = role === 'HOSPITAL' ? 'HOSPITAL' : ['DISPATCHER', 'ADMIN'].includes(role) ? 'CENTER' : 'STATION'
  const units = unitType === 'HOSPITAL' ? hospitals.data ?? [] : unitType === 'STATION' ? stations.data ?? [] : []
  return (
    <AppDialog open onClose={onClose} icon="swap_horiz" title={`Đổi vai trò / đơn vị · ${user.username}`} confirmLabel="Lưu" busy={update.isPending} confirmDisabled={unitType !== 'CENTER' && !unitId} onConfirm={() => update.mutate({ id: user.id, role, unitId: unitType === 'CENTER' ? null : unitId })}>
      <TextField select label="Vai trò" value={role} onChange={(e) => (setRole(e.target.value as Role), setUnitId(''))}>
        {(Object.keys(roleLabel) as Role[]).map((r) => (
          <MenuItem key={r} value={r}>
            {roleLabel[r]}
          </MenuItem>
        ))}
      </TextField>
      {unitType !== 'CENTER' && (
        <TextField select label={unitType === 'HOSPITAL' ? 'Bệnh viện' : 'Trạm'} value={unitId} onChange={(e) => setUnitId(e.target.value)}>
          {units.map((u) => (
            <MenuItem key={u.id} value={u.id}>
              {u.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      <Notice>Người dùng được đăng xuất khỏi các phiên đang mở để áp dụng quyền mới.</Notice>
    </AppDialog>
  )
}

/** Row menu of AD-01 and header actions of AD-04. */
export function AccountMenu({ user }: { user: AccountView }) {
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [dialog, setDialog] = useState<'reset' | 'role' | 'disable' | null>(null)
  const act = useAccountAction()
  const close = () => setAnchor(null)
  return (
    <Box onClick={(e) => e.stopPropagation()}>
      <IconButton aria-label={`Thao tác cho ${user.username}`} onClick={(e) => setAnchor(e.currentTarget)}>
        <Icon name="more_vert" />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}>
        {user.status === 'LOCKED' && (
          <MenuItem onClick={() => (close(), act.mutate({ id: user.id, action: 'unlock' }))}>
            <ListItemIcon>
              <Icon name="lock_open" />
            </ListItemIcon>
            Mở khoá tài khoản
          </MenuItem>
        )}
        {user.status === 'ACTIVE' && (
          <MenuItem onClick={() => (close(), act.mutate({ id: user.id, action: 'lock' }))}>
            <ListItemIcon>
              <Icon name="lock" />
            </ListItemIcon>
            Khoá tài khoản
          </MenuItem>
        )}
        <MenuItem onClick={() => (close(), setDialog('reset'))}>
          <ListItemIcon>
            <Icon name="key" />
          </ListItemIcon>
          Đặt lại mật khẩu
        </MenuItem>
        <MenuItem onClick={() => (close(), setDialog('role'))}>
          <ListItemIcon>
            <Icon name="swap_horiz" />
          </ListItemIcon>
          Đổi vai trò / đơn vị
        </MenuItem>
        <MenuItem onClick={() => (close(), navigate(`/admin/audit-logs?q=${encodeURIComponent(user.username)}`))}>
          <ListItemIcon>
            <Icon name="history" />
          </ListItemIcon>
          Xem nhật ký người dùng
        </MenuItem>
        {user.status === 'DISABLED' ? (
          <MenuItem onClick={() => (close(), act.mutate({ id: user.id, action: 'enable' }))}>
            <ListItemIcon>
              <Icon name="restart_alt" />
            </ListItemIcon>
            Kích hoạt lại
          </MenuItem>
        ) : (
          <MenuItem sx={{ color: 'error.main' }} onClick={() => (close(), setDialog('disable'))}>
            <ListItemIcon sx={{ color: 'error.main' }}>
              <Icon name="cancel" />
            </ListItemIcon>
            Vô hiệu hoá tài khoản
          </MenuItem>
        )}
      </Menu>
      {dialog === 'reset' && <ResetPasswordDialog user={user} onClose={() => setDialog(null)} />}
      {dialog === 'role' && <RoleDialog user={user} onClose={() => setDialog(null)} />}
      <AppDialog
        open={dialog === 'disable'}
        onClose={() => setDialog(null)}
        icon="cancel"
        iconColor="error.main"
        title={`Vô hiệu hoá ${user.username}?`}
        description="Người dùng không đăng nhập được nữa; dữ liệu và nhật ký vẫn được giữ. Dùng khi nghỉ việc hoặc chuyển đơn vị."
        confirmLabel="Vô hiệu hoá"
        confirmColor="error"
        busy={act.isPending}
        onConfirm={() => act.mutate({ id: user.id, action: 'disable' }, { onSuccess: () => setDialog(null) })}
      />
    </Box>
  )
}
