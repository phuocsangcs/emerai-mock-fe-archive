import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, Button, ButtonBase, CircularProgress, Stack, Typography } from '@mui/material'
import type { PatientView } from '@/shared/api/views'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { useAssignPatient, useMission } from '../api'
import { EmptyMission } from '../components/CrewParts'

const MISSION = '/crew/doctor/mission'
const NEW = '__new__'

function Option({
  on,
  disabled,
  onClick,
  title,
  aside,
  lines,
}: {
  on: boolean
  disabled?: boolean
  onClick: () => void
  title: string
  aside?: React.ReactNode
  lines: string[]
}) {
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.25,
        p: 1.5,
        borderRadius: 1,
        textAlign: 'left',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: on ? 'primary.main' : 'surface.highest',
        boxShadow: on ? (t) => `inset 0 0 0 1px ${t.palette.primary.main}` : 'none',
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <Icon
        name={on ? 'radio_button_checked' : 'radio_button_unchecked'}
        color={on ? '#2A5EA8' : '#74777F'}
        sx={{ mt: 0.25 }}
      />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography sx={{ fontSize: 15, fontWeight: 500, flex: 1 }}>{title}</Typography>
          {aside}
        </Stack>
        {lines.map((l) => (
          <Typography key={l} variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {l}
          </Typography>
        ))}
      </Box>
    </ButtonBase>
  )
}

const stateOf = (p: PatientView) =>
  p.unitCode
    ? `Đã gán cho xe ${p.unitCode}`
    : p.verified
      ? 'Đã xác minh · chưa gán xe'
      : 'Mô tả sơ bộ từ cuộc gọi'

/** CD-01b: at the scene the doctor picks which patient this vehicle takes (one per vehicle). */
export function PatientPickPage() {
  const navigate = useNavigate()
  const { data: m, isLoading } = useMission()
  const assign = useAssignPatient()
  const [picked, setPicked] = useState<string | null>(null)
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader back={MISSION} title="Chọn bệnh nhân" />
        <EmptyMission />
      </>
    )
  const onScene = m.order.status === 'ON_SCENE'
  const free = m.incidentPatients.filter((p) => !p.unitCode)
  // Default to the first patient nobody has taken yet.
  const sel = picked ?? free[0]?.id ?? NEW
  return (
    <>
      <MobileHeader
        back={MISSION}
        title="Chọn bệnh nhân cho xe"
        subtitle={`#${m.incident.id} · xe ${m.unit.plate}`}
      />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2, flex: 1 }}>
        {m.patient ? (
          <Notice tone="success" icon="check_circle">
            Xe này đã nhận {m.patient.label}. Mỗi xe chở tối đa 1 bệnh nhân.
          </Notice>
        ) : !onScene ? (
          <Notice tone="caution">Chỉ gán bệnh nhân khi xe đã tới hiện trường.</Notice>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Chọn bệnh nhân bạn đã đánh giá tại hiện trường. Mỗi xe chở tối đa 1 bệnh nhân; bệnh nhân
            đã gán cho xe khác không chọn được.
          </Typography>
        )}
        {m.incidentPatients.map((p) => (
          <Option
            key={p.id}
            on={!m.patient && sel === p.id}
            disabled={!!m.patient || !onScene || !!p.unitCode}
            onClick={() => setPicked(p.id)}
            title={p.label}
            aside={p.verified ? <PriorityChip level={p.priority} /> : undefined}
            lines={[p.summary, stateOf(p)]}
          />
        ))}
        <Option
          on={!m.patient && sel === NEW}
          disabled={!!m.patient || !onScene}
          onClick={() => setPicked(NEW)}
          title="Bệnh nhân khác"
          lines={['Phát hiện tại hiện trường, chưa có trong mô tả của người gọi']}
        />
        <Box sx={{ flex: 1 }} />
        {m.patient ? (
          <Button
            variant="contained"
            size="large"
            sx={{ height: 52 }}
            onClick={() => navigate(MISSION, { replace: true })}
          >
            Về nhiệm vụ
          </Button>
        ) : (
          <Button
            variant="contained"
            size="large"
            sx={{ height: 52 }}
            startIcon={<Icon name="person_check" size={20} />}
            disabled={!onScene || assign.isPending}
            onClick={() =>
              assign.mutate(
                { orderId: m.order.id, patientId: sel },
                { onSuccess: () => navigate(MISSION, { replace: true }) },
              )
            }
          >
            Xác minh và gán cho xe này
          </Button>
        )}
      </Stack>
    </>
  )
}
