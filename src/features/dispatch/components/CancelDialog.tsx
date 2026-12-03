import { useState } from 'react'
import { FormControlLabel, Radio, RadioGroup, TextField } from '@mui/material'
import { AppDialog } from '@/shared/ui/AppDialog'
import { useCancelIncident } from '../api'

const REASONS = ['Không còn bệnh nhân cần hỗ trợ cấp cứu', 'Cuộc gọi trùng — đã gắn vào sự cố khác', 'Bệnh nhân đã được đưa đi bằng phương tiện khác', 'Cuộc gọi giả / quấy rối']

/** D-03b: cancel with a mandatory reason. Active units and their stations are notified. */
export function CancelDialog({ open, onClose, incidentId, activeUnits, onDone }: { open: boolean; onClose: () => void; incidentId: string; activeUnits: string[]; onDone?: () => void }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const cancel = useCancelIncident(incidentId, () => {
    onClose()
    onDone?.()
  })
  const dup = reason.startsWith('Cuộc gọi trùng')
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      icon="cancel"
      iconColor="error.main"
      title={`Huỷ sự cố #${incidentId}?`}
      description={`${activeUnits.length ? `Mọi đơn vị đang điều động (${activeUnits.join(', ')}) và trạm chủ quản nhận thông báo huỷ ngay; ` : ''}lý do được lưu vào nhật ký. Chỉ huỷ khi không còn bệnh nhân nào cần cấp cứu.`}
      confirmLabel="Xác nhận huỷ sự cố"
      confirmIcon="cancel"
      confirmColor="error"
      confirmDisabled={!reason || (dup && !note.trim())}
      busy={cancel.isPending}
      onConfirm={() => cancel.mutate({ reason, note })}
      width={420}
    >
      <RadioGroup value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Lý do huỷ (bắt buộc)">
        {REASONS.map((r) => (
          <FormControlLabel key={r} value={r} control={<Radio size="small" />} label={r} slotProps={{ typography: { sx: { fontSize: 14 } } }} />
        ))}
      </RadioGroup>
      <TextField label={dup ? 'Sự cố trùng (bắt buộc)' : 'Ghi chú (tuỳ chọn)'} value={note} onChange={(e) => setNote(e.target.value)} placeholder={dup ? '#C-1040 · cùng vị trí, cùng thời điểm' : ''} />
    </AppDialog>
  )
}
