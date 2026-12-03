import { useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { Box, Button, CircularProgress, Paper, Stack, Tab, Tabs, Typography } from '@mui/material'
import type { OrderView, PatientView } from '@/shared/api/views'
import { timeOf } from '@/shared/lib/format'
import { ORDER_STATUS, OUTCOME, PHASE } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { MapView, type MapMarker } from '@/shared/ui/MapView'
import { PageHeader } from '@/shared/ui/PageHeader'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { Timeline } from '@/shared/ui/Timeline'
import type { Tone } from '@/shared/ui/tones'
import { useToast } from '@/shared/ui/toast'
import { useDashboard, useIncident } from '../api'
import { CancelDialog } from '../components/CancelDialog'
import { CloseDialog } from '../components/CloseDialog'
import { DispatchDialog } from '../components/DispatchDialog'
import { StateLabel } from '../components/OrderCard'
import { orderTime } from '../text'
import { caseFacts } from '@/shared/lib/caseFacts'
import { Fields } from '@/shared/ui/Fields'

const ACTIVE = (o: OrderView) => !['COMPLETED', 'SUPERSEDED', 'CANCELLED'].includes(o.status)

function patientState(p: PatientView): { label: string; tone: Tone } {
  if (p.outcome) return { label: OUTCOME[p.outcome], tone: 'success' }
  if (!p.verified) return { label: 'Chưa xác nhận tại hiện trường', tone: 'neutral' }
  if (p.orderStatus === 'TRANSPORTING' || p.orderStatus === 'AT_HOSPITAL')
    return ORDER_STATUS[p.orderStatus]
  if (!p.hospitalName) return { label: 'Chờ chọn bệnh viện', tone: 'caution' }
  return { label: 'Đã chọn bệnh viện', tone: 'info' }
}

const muted = (text: string) => (
  <Typography variant="body2" color="text.secondary" component="span">
    {text}
  </Typography>
)

/** D-03 (+ D-03b/c/d dialogs): incident facts with its orders and patients; progress and map beside. */
export function CaseDetailPage() {
  const { incidentId } = useParams()
  const location = useLocation()
  const toast = useToast()
  const { data } = useIncident(incidentId)
  const dash = useDashboard()
  const [tab, setTab] = useState<'orders' | 'patients'>('orders')
  const [dialog, setDialog] = useState<'dispatch' | 'cancel' | 'close' | null>(
    (location.state as { open?: 'dispatch' } | null)?.open ?? null,
  )
  if (!data) return <CircularProgress />
  const { incident: i, orders, patients, timeline } = data
  const open = i.status === 'OPEN'
  const units =
    dash.data?.units.filter((u) => orders.some((o) => o.unitId === u.id && ACTIVE(o))) ?? []
  const markers: MapMarker[] = [
    { id: i.id, kind: 'incident', position: i.location, label: `#${i.id}` },
    ...units.map((u) => ({
      id: u.id,
      kind: 'unit' as const,
      position: u.position,
      status: u.status,
      label: u.code,
    })),
  ]
  const codeOf = (orderId: string | null) => orders.find((o) => o.id === orderId)?.unitCode
  return (
    <>
      <PageHeader
        back="/dispatch"
        badges={<PriorityChip level={i.priority} />}
        title={
          <Stack direction="row" spacing={1.25} component="span" sx={{ alignItems: 'center' }}>
            <span>
              #{i.id} · {i.title}
            </span>
            <StatusChip label={PHASE[i.phase].label} tone={PHASE[i.phase].tone} dot={open} />
          </Stack>
        }
        actions={
          open && (
            <>
              {i.priority !== 'P4' && (
                <Button
                  variant="contained"
                  startIcon={<Icon name="add" size={18} />}
                  onClick={() => setDialog('dispatch')}
                >
                  Tạo lệnh điều động
                </Button>
              )}
              <Button
                variant="outlined"
                startIcon={<Icon name="check_circle" size={18} />}
                onClick={() => setDialog('close')}
              >
                Đóng sự cố
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<Icon name="cancel" size={18} />}
                onClick={() => setDialog('cancel')}
              >
                Huỷ sự cố
              </Button>
            </>
          )
        }
      />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 320px',
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <SectionCard title="Thông tin sự cố">
            <Fields items={caseFacts(i)} />
          </SectionCard>
          <Paper sx={{ overflow: 'hidden' }}>
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              sx={{ px: 1, borderBottom: 1, borderColor: 'surface.high' }}
            >
              <Tab value="orders" label={`Lệnh điều động (${orders.length})`} />
              <Tab value="patients" label={`Bệnh nhân và tuyến trình (${patients.length})`} />
            </Tabs>
            {tab === 'orders' ? (
              <DataTable
                bare
                rows={orders}
                rowKey={(o) => o.id}
                empty="Chưa có lệnh điều động."
                columns={[
                  {
                    key: 'unit',
                    nowrap: true,
                    header: 'Đơn vị',
                    strong: true,
                    render: (o) => o.unitCode,
                    width: 72,
                  },
                  {
                    key: 'plate',
                    nowrap: true,
                    header: 'Biển số',
                    render: (o) => o.plate,
                    width: 100,
                  },
                  { key: 'station', header: 'Trạm', render: (o) => o.stationName },
                  {
                    key: 'patient',
                    header: 'Bệnh nhân',
                    render: (o) => o.patientLabel ?? muted('—'),
                  },
                  {
                    key: 'status',
                    nowrap: true,
                    header: 'Trạng thái',
                    render: (o) => (
                      <StateLabel
                        label={ORDER_STATUS[o.status].label}
                        tone={ORDER_STATUS[o.status].tone}
                      />
                    ),
                    width: 150,
                  },
                  {
                    key: 'time',
                    nowrap: true,
                    header: 'Thời gian',
                    width: 190,
                    render: (o) => {
                      const moving =
                        (o.status === 'EN_ROUTE' || o.status === 'TRANSPORTING') &&
                        o.progress !== null &&
                        o.progress < 1
                      return (
                        <>
                          {orderTime(o) ?? muted('—')}
                          {moving && (
                            <Box
                              sx={{
                                mt: 0.5,
                                height: 3,
                                borderRadius: 2,
                                bgcolor: 'surface.highest',
                              }}
                            >
                              <Box
                                sx={{
                                  height: 3,
                                  borderRadius: 2,
                                  width: `${o.progress! * 100}%`,
                                  bgcolor: 'primary.main',
                                  transition: 'width 1s',
                                }}
                              />
                            </Box>
                          )}
                        </>
                      )
                    },
                  },
                  { key: 'dest', header: 'Bệnh viện', render: (o) => o.hospitalName ?? muted('—') },
                  {
                    key: 'note',
                    header: 'Ghi chú',
                    render: (o) =>
                      o.status === 'SUPERSEDED' ? (
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <span>{o.reason ?? 'Đã được thay thế'}</span>
                          <Button
                            size="small"
                            startIcon={<Icon name="call" size={16} />}
                            onClick={() => toast(`Đang gọi ${o.stationName} (giả lập)`, 'info')}
                            sx={{ flexShrink: 0 }}
                          >
                            Gọi trạm
                          </Button>
                        </Stack>
                      ) : o.supersedesId ? (
                        `Thay ${codeOf(o.supersedesId) ?? 'xe trước'}`
                      ) : (
                        muted('—')
                      ),
                  },
                ]}
              />
            ) : (
              <DataTable
                bare
                rows={patients}
                rowKey={(p) => p.id}
                empty="Chưa có bệnh nhân nào."
                columns={[
                  {
                    key: 'name',
                    nowrap: true,
                    header: 'Bệnh nhân',
                    strong: true,
                    render: (p) => p.label,
                    width: 100,
                  },
                  {
                    key: 'level',
                    nowrap: true,
                    header: 'Mức độ',
                    render: (p) =>
                      p.verified ? <PriorityChip level={p.priority} /> : muted('Chưa phân loại'),
                    width: 110,
                  },
                  { key: 'summary', header: 'Mô tả', render: (p) => p.summary },
                  {
                    key: 'unit',
                    nowrap: true,
                    header: 'Xe',
                    render: (p) => p.unitCode ?? muted('Chưa gán'),
                    width: 80,
                  },
                  {
                    key: 'hospital',
                    header: 'Bệnh viện',
                    render: (p) => p.hospitalName ?? muted('—'),
                  },
                  {
                    key: 'eta',
                    nowrap: true,
                    header: 'Dự kiến tới',
                    render: (p) => (p.notice?.etaAt ? timeOf(p.notice.etaAt) : muted('—')),
                    width: 96,
                  },
                  {
                    key: 'notice',
                    header: 'Thông báo tiếp nhận',

                    render: (p) =>
                      p.notice
                        ? p.notice.openedAt
                          ? `Bệnh viện đã tiếp nhận lúc ${timeOf(p.notice.openedAt)}`
                          : 'Bệnh viện chưa xem'
                        : muted('Chưa gửi'),
                  },
                  {
                    key: 'state',
                    nowrap: true,
                    header: 'Trạng thái',

                    render: (p) => {
                      const s = patientState(p)
                      return <StateLabel label={s.label} tone={s.tone} />
                    },
                  },
                ]}
              />
            )}
          </Paper>
        </Stack>
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <SectionCard title="Tiến trình">
            <Timeline
              steps={timeline.map((t) => ({
                label: t.label,
                detail: t.detail ?? (t.at ? timeOf(t.at) : undefined),
                state: t.state,
              }))}
            />
          </SectionCard>
          <Paper sx={{ overflow: 'hidden', height: 240 }}>
            <MapView markers={markers} controls={false} minZoomSpan={200} />
          </Paper>
        </Stack>
      </Box>
      <DispatchDialog open={dialog === 'dispatch'} onClose={() => setDialog(null)} incident={i} />
      <CancelDialog
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        incidentId={i.id}
        activeUnits={i.activeUnits}
      />
      <CloseDialog open={dialog === 'close'} onClose={() => setDialog(null)} incidentId={i.id} />
    </>
  )
}
