import type { ReactNode } from 'react'
import { CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { MobileHeader } from '@/shared/layouts/MobileHeader'
import { caseFacts } from '@/shared/lib/caseFacts'
import { timeOf } from '@/shared/lib/format'
import { ORDER_STATUS } from '@/shared/lib/labels'
import { Fields } from '@/shared/ui/Fields'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { StatusChip } from '@/shared/ui/StatusChip'
import { Timeline } from '@/shared/ui/Timeline'
import { useMission } from '../api'
import { CallDispatcherButton, EmptyMission } from '../components/CrewParts'

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Typography sx={{ fontSize: 15, fontWeight: 500, mb: 1 }}>{title}</Typography>
      {children}
    </Paper>
  )
}

/**
 * CD-01c / CN-01c: the whole case for the doctor and nurse, with the same facts the dispatcher
 * sees: case information, every patient, every vehicle sent, and the timeline.
 */
export function CaseInfoPage() {
  const { data: m, isLoading } = useMission()
  if (isLoading) return <CircularProgress sx={{ m: 'auto' }} />
  if (!m)
    return (
      <>
        <MobileHeader title="Chi tiết ca" back={true} />
        <EmptyMission />
      </>
    )
  const i = m.incident
  return (
    <>
      <MobileHeader
        title={`Chi tiết ca #${i.id}`}
        subtitle={i.title}
        back={true}
        actions={<CallDispatcherButton />}
      />
      <Stack spacing={1.5} sx={{ px: 2, pb: 2 }}>
        <Block title="Thông tin ca">
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
            <PriorityChip level={i.priority} />
            <Typography variant="caption" color="text.secondary">
              Tạo lúc {timeOf(i.createdAt)} · {i.createdBy}
            </Typography>
          </Stack>
          <Fields stack items={caseFacts(i)} />
        </Block>
        <Block title={`Bệnh nhân của ca · ${m.incidentPatients.length}`}>
          <Stack spacing={1.25}>
            {m.incidentPatients.map((p) => (
              <Stack
                key={p.id}
                spacing={0.25}
                sx={{
                  p: 1.25,
                  borderRadius: 1,
                  bgcolor: p.id === m.patient?.id ? 'container.primary' : 'surface.low',
                }}
              >
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Typography variant="body2" sx={{ fontWeight: 500, flex: 1 }}>
                    {p.label}
                    {p.name ? ` · ${p.name}` : ''}
                    {p.age ? ` · ${p.age} tuổi` : ''}
                  </Typography>
                  {p.verified && <PriorityChip level={p.priority} />}
                </Stack>
                <Typography variant="body2">{p.summary}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {p.id === m.patient?.id
                    ? 'Bệnh nhân của xe này'
                    : p.unitCode
                      ? `Đã gán cho xe ${p.unitCode}`
                      : p.verified
                        ? 'Đã xác minh, chưa gán xe'
                        : 'Mô tả sơ bộ từ cuộc gọi'}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Block>
        <Block title={`Xe trong ca · ${m.incidentOrders.length}`}>
          <Stack spacing={1}>
            {m.incidentOrders.map((o) => (
              <Stack key={o.id} direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
                <Typography variant="body2" sx={{ fontWeight: 500, width: 48 }}>
                  {o.unitCode}
                </Typography>
                <Typography variant="body2" sx={{ flex: 1 }}>
                  {o.plate} · {o.stationName}
                  {o.id === m.order.id ? ' · xe của bạn' : ''}
                </Typography>
                <StatusChip
                  label={ORDER_STATUS[o.status].label}
                  tone={ORDER_STATUS[o.status].tone}
                />
              </Stack>
            ))}
          </Stack>
        </Block>
        <Block title="Tiến trình">
          <Timeline
            steps={m.timeline.map((t) => ({
              label: t.label,
              detail: t.detail ?? (t.at ? timeOf(t.at) : undefined),
              state: t.state,
            }))}
          />
        </Block>
      </Stack>
    </>
  )
}
