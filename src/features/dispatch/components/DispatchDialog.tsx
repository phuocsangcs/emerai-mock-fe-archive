import { useEffect, useState } from 'react'
import { Box, Checkbox, CircularProgress, FormControlLabel, Stack, TextField } from '@mui/material'
import type { Incident } from '@/shared/api/types'
import { AppDialog } from '@/shared/ui/AppDialog'
import { Notice } from '@/shared/ui/Notice'
import { useDispatch, useUnitOptions } from '../api'
import { AMBULANCE_TYPE } from '@/shared/lib/labels'

type Props = { open: boolean; onClose: () => void; incident: Pick<Incident, 'id' | 'address' | 'location' | 'estimatedPatients'>; preselected?: string[]; onDone?: () => void }

/** D-03c: create dispatch orders for one or more eligible units, ranked by ETA from their base. */
export function DispatchDialog({ open, onClose, incident, preselected, onDone }: Props) {
  const options = useUnitOptions(incident.id, open)
  const [picked, setPicked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const dispatch = useDispatch(incident.id, () => {
    onClose()
    onDone?.()
  })
  useEffect(() => {
    if (!open) return
    setNote('')
    setPicked(preselected?.length ? preselected : [])
  }, [open, preselected])
  useEffect(() => {
    if (open && !picked.length && options.data?.[0] && !preselected?.length) setPicked([options.data[0].unitId])
  }, [open, options.data, picked.length, preselected])

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const recommended = options.data?.find((o) => o.recommended)?.unitId
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      icon="ambulance"
      title={`Tạo lệnh điều động cho #${incident.id}`}
      description={
        <>Địa chỉ: {incident.address}</>
      }
      confirmLabel={picked.length > 1 ? `Tạo ${picked.length} lệnh điều động` : 'Tạo lệnh điều động'}
      confirmIcon="send"
      confirmDisabled={!picked.length}
      busy={dispatch.isPending}
      onConfirm={() => dispatch.mutate({ unitIds: picked, note })}
      width={420}
    >
      {options.isLoading && <CircularProgress size={22} sx={{ mx: 'auto' }} />}
      {options.data?.length === 0 && <Notice tone="error">Không còn đơn vị sẵn sàng trong ca. Liên hệ trạm hoặc chờ đơn vị về trạm.</Notice>}
      <Stack>
        {options.data?.map((o) => (
          <FormControlLabel
            key={o.unitId}
            control={<Checkbox checked={picked.includes(o.unitId)} onChange={() => toggle(o.unitId)} />}
            sx={{ mx: 0, py: 0.25, '& .MuiFormControlLabel-label': { flex: 1 } }}
            label={
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%' }}>
                <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                  <Box component="span" sx={{ display: 'block', fontSize: 14, fontWeight: 500 }}>
                    {o.code}
                    {o.recommended && (
                      <Box component="span" sx={{ ml: 1, color: 'primary.main', fontSize: 12 }}>
                        Gần nhất
                      </Box>
                    )}
                  </Box>
                  <Box component="span" sx={{ display: 'block', fontSize: 12, color: 'text.secondary' }}>
                    {AMBULANCE_TYPE[o.type]} · {o.stationName} · {o.plate}
                  </Box>
                </Box>
                <Box component="span" sx={{ fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap' }}>
                  {o.etaMinutes} phút
                </Box>
              </Box>
            }
          />
        ))}
      </Stack>
      {picked.length === 1 && recommended && picked[0] !== recommended && (
        <Notice tone="caution">Chọn khác đơn vị đề xuất: thao tác được ghi vào nhật ký kiểm tra.</Notice>
      )}
      <TextField label="Ghi chú cho các đơn vị" value={note} onChange={(e) => setNote(e.target.value)} placeholder={`${incident.estimatedPatients} ${incident.estimatedPatients > 1 ? 'nạn nhân ước tính' : 'bệnh nhân ước tính'}…`} multiline maxRows={3} />
    </AppDialog>
  )
}
