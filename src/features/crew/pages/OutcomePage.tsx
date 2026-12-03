import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material'
import { useAuth } from '@/features/auth/useAuth'
import type { MissionOutcome, PatientCondition } from '@/shared/api/types'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { dateOf, timeOf } from '@/shared/lib/format'
import { AVPU, OUTCOME, PATIENT_CONDITION } from '@/shared/lib/labels'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { CallDispatcherButton, EmptyMission } from '../components/CrewParts'
import { useMission, useOutcome } from '../api'

/** CD-06 (doctor confirms) / CN-05 (nurse records what the doctor confirmed). */
export function OutcomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  const atHospital = m?.order.status === 'AT_HOSPITAL'
  const [outcome, setOutcome] = useState<MissionOutcome | ''>('')
  const [receiver, setReceiver] = useState('')
  const [note, setNote] = useState('')
  const [condition, setCondition] = useState<PatientCondition>('STABLE')
  const [summary, setSummary] = useState<string | null>(null)
  const save = useOutcome(() => navigate('/crew', { replace: true }))
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader title="Kết quả nhiệm vụ" />
        <EmptyMission />
      </>
    )
  const nurse = user?.role === 'NURSE'
  const lead = m.unit.members.find((x) => x.role === 'DOCTOR')
  const value = outcome || (atHospital ? 'HANDED_OVER' : '')
  const now = new Date().toISOString()
  const p = m.patient
  // Draft from the record: who, what, latest vital signs, what was done.
  const draft = p
    ? [
        p.summary,
        p.vitals
          ? `Sinh hiệu lúc ${timeOf(p.vitals.at)}: huyết áp ${p.vitals.bp} mmHg, mạch ${p.vitals.pulse} lần/phút, SpO₂ ${p.vitals.spo2}%, nhịp thở ${p.vitals.rr} lần/phút, ý thức ${AVPU[p.vitals.avpu]?.toLowerCase() ?? '—'}.`
          : '',
        p.care.length ? `Đã xử trí: ${p.care.map((c) => c.text).join('; ')}.` : '',
        p.history ? `Tiền sử: ${p.history}.` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : ''
  const text = summary ?? draft
  return (
    <>
      <MobileHeader
        title={nurse ? 'Ghi kết quả nhiệm vụ' : 'Kết thúc nhiệm vụ'}
        subtitle={`#${m.incident.id}${m.hospital ? ` · đích đến ${m.hospital.name}` : ''}`}
        back={true}
        actions={<CallDispatcherButton />}
      />
      <Box sx={{ px: 2, pb: 2, display: 'grid', gap: 1.5 }}>
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 400, mb: 1 }}>
            Kết quả nhiệm vụ
          </Typography>
          <RadioGroup value={value} onChange={(e) => setOutcome(e.target.value as MissionOutcome)}>
            {(Object.keys(OUTCOME) as MissionOutcome[]).map((k) => (
              <FormControlLabel
                key={k}
                value={k}
                disabled={k === 'HANDED_OVER' && !atHospital}
                control={<Radio />}
                label={OUTCOME[k]}
                slotProps={{ typography: { sx: { fontSize: 15 } } }}
              />
            ))}
          </RadioGroup>
        </Paper>
        {value === 'HANDED_OVER' && (
          <Paper sx={{ p: 2, display: 'grid', gap: 1.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 400 }}>
              Biên bản bàn giao
            </Typography>
            <TextField
              size="medium"
              label="Thời điểm bàn giao"
              value={`${timeOf(now)} · ${dateOf(now)}`}
              slotProps={{ input: { readOnly: true } }}
            />
            <TextField
              size="medium"
              select
              label="Tình trạng lúc bàn giao"
              value={condition}
              onChange={(e) => setCondition(e.target.value as PatientCondition)}
            >
              {(Object.keys(PATIENT_CONDITION) as PatientCondition[]).map((k) => (
                <MenuItem key={k} value={k}>
                  {PATIENT_CONDITION[k]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="medium"
              label="Tóm tắt bàn giao"
              value={text}
              onChange={(e) => setSummary(e.target.value)}
              multiline
              minRows={4}
              helperText="Điền sẵn từ hồ sơ, sửa nếu cần"
            />
            <TextField
              size="medium"
              label="Người nhận bàn giao (nếu biết)"
              placeholder={`Bác sĩ khoa Cấp cứu ${m.hospital?.name ?? ''}`}
              value={receiver}
              onChange={(e) => setReceiver(e.target.value)}
            />
            <TextField
              size="medium"
              label="Ghi chú khác"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              multiline
              minRows={2}
            />
            <Typography variant="caption" color="text.secondary">
              Bấm xác nhận là {lead?.displayName ?? 'bác sĩ kíp'} ký bàn giao. Bệnh viện ký nhận
              trên màn hình của họ.
            </Typography>
          </Paper>
        )}
        <Notice tone="caution">
          {nurse
            ? `Kết quả do ${lead?.displayName ?? 'bác sĩ'} xác nhận; hệ thống ghi ${user?.displayName} là người nhập.`
            : `Ghi ${user?.displayName} chịu trách nhiệm. Lệnh của xe hoàn tất ngay; ca do điều phối viên đóng riêng.`}
        </Notice>
        <Button
          variant="contained"
          size="large"
          sx={{ height: 52 }}
          startIcon={<Icon name="check" size={20} />}
          disabled={!value || save.isPending}
          onClick={() =>
            save.mutate({
              orderId: m.order.id,
              outcome: value as MissionOutcome,
              ...(value === 'HANDED_OVER' ? { condition, summary: text, receiver, note } : {}),
            })
          }
        >
          {nurse ? 'Ghi kết quả đã được bác sĩ xác nhận' : 'Xác nhận kết quả nhiệm vụ'}
        </Button>
      </Box>
    </>
  )
}
