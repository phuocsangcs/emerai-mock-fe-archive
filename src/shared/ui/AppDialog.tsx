import type { ReactNode } from 'react'
import { Box, Button, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material'
import { Icon } from './Icon'

type Props = {
  open: boolean
  onClose: () => void
  /** Material Symbol shown centred above the title, as in the Figma dialogs. */
  icon?: string
  iconColor?: string
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  confirmLabel?: string
  confirmIcon?: string
  confirmColor?: 'primary' | 'error'
  confirmDisabled?: boolean
  onConfirm?: () => void
  busy?: boolean
  cancelLabel?: string
  width?: number
}

/** M3 basic dialog: icon, headline, supporting text, content, text + filled action. */
export function AppDialog({
  open,
  onClose,
  icon,
  iconColor,
  title,
  description,
  children,
  confirmLabel,
  confirmIcon,
  confirmColor = 'primary',
  confirmDisabled,
  onConfirm,
  busy,
  cancelLabel = 'Quay lại',
  width = 390,
}: Props) {
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} slotProps={{ paper: { sx: { width, maxWidth: 'calc(100% - 32px)' } } }}>
      <DialogContent sx={{ pt: 3, pb: 1 }}>
        <Stack spacing={1.5}>
          {icon && (
            <Box sx={{ display: 'flex', justifyContent: 'center', color: iconColor ?? `${confirmColor}.main` }}>
              <Icon name={icon} size={26} />
            </Box>
          )}
          <Typography variant="h6" component="h2" sx={{ textAlign: icon ? 'center' : 'left', fontSize: 22 }}>
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" component="div">
              {description}
            </Typography>
          )}
          {children}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5, gap: 1 }}>
        <Button onClick={onClose} disabled={busy}>
          {cancelLabel}
        </Button>
        {confirmLabel && (
          <Button
            variant="contained"
            color={confirmColor}
            onClick={onConfirm}
            disabled={confirmDisabled || busy}
            startIcon={confirmIcon ? <Icon name={confirmIcon} size={18} /> : undefined}
          >
            {confirmLabel}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
