import { useState } from 'react'
import { Box, CircularProgress, TextField, Typography } from '@mui/material'
import { AppDialog } from '@/shared/ui/AppDialog'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { Notice } from '@/shared/ui/Notice'
import { useCloseCheck, useCloseIncident } from '../api'

/** D-03d: the system checks the closing conditions; a closed incident is read-only. */
export function CloseDialog({ open, onClose, incidentId }: { open: boolean; onClose: () => void; incidentId: string }) {
  const [note, setNote] = useState('')
  const check = useCloseCheck(incidentId, open)
  const close = useCloseIncident(incidentId, onClose)
  const c = check.data
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      icon="check_circle"
      title={`Đóng sự cố #${incidentId}?`}
      description={c?.canClose ? 'Hệ thống đã kiểm tra điều kiện đóng. Sự cố đã đóng chỉ còn xem: không gắn thêm cuộc gọi, không tạo lệnh mới.' : 'Hệ thống kiểm tra điều kiện đóng trước khi cho phép.'}
      confirmLabel="Đóng sự cố"
      confirmIcon="check"
      confirmDisabled={!c?.canClose}
      busy={close.isPending}
      onConfirm={() => close.mutate({ note })}
      width={420}
    >
      {check.isLoading && <CircularProgress size={22} sx={{ mx: 'auto' }} />}
      {c && (
        <>
          <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
            Điều kiện đóng
          </Typography>
          <InfoGrid
            items={[
              { label: 'Bệnh nhân đã xác nhận', value: c.patientsDone },
              { label: 'Lệnh điều động', value: c.ordersDone },
              ...c.lines,
              { label: 'Ước tính ban đầu', value: c.estimate },
            ]}
          />
          {c.blockers.length > 0 && (
            <Notice tone="error">
              <Box component="ul" sx={{ m: 0, pl: 2 }}>
                {c.blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </Box>
            </Notice>
          )}
          {c.canClose && <TextField label="Ghi chú đóng sự cố (tuỳ chọn)" value={note} onChange={(e) => setNote(e.target.value)} />}
        </>
      )}
    </AppDialog>
  )
}
