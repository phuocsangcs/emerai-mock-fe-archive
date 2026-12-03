import { useParams } from 'react-router'
import { Box, Button, CircularProgress } from '@mui/material'
import { useNow } from '@/shared/api/useLastSync'
import { ago, km, timeOf } from '@/shared/lib/format'
import { LOAD } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { MapView } from '@/shared/ui/MapView'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useToast } from '@/shared/ui/toast'
import { useHospital } from '../api'
import { LoadChip } from '@/shared/ui/HospitalChips'

export const FACILITY_LEVEL = {
  OK: { label: 'Còn chỗ', tone: 'success' },
  LOW: { label: 'Sắp đầy', tone: 'caution' },
  NONE: { label: 'Không nhận', tone: 'error' },
  READY: { label: 'Sẵn sàng', tone: 'success' },
} as const

/** D-07: hospital facts, available facilities, status history and location. */
export function HospitalDetailPage() {
  const { hospitalId } = useParams()
  const { data: h } = useHospital(hospitalId)
  const now = useNow(5000)
  const toast = useToast()
  if (!h) return <CircularProgress />
  return (
    <>
      <PageHeader
        back="/dispatch/hospitals"
        title={h.name}
        badges={undefined}
        subtitle={`${h.address} · cập nhật ${timeOf(h.reportedAt)} bởi ${h.reportedBy ?? '—'} (${ago(h.reportedAt, now)})`}
        actions={
          <Button variant="contained" color="inherit" sx={{ bgcolor: 'container.primary', color: 'container.onPrimary' }} startIcon={<Icon name="call" size={18} />} onClick={() => toast(`Đang gọi khoa Cấp cứu ${h.hotline} (giả lập)`, 'info')}>
            Gọi khoa Cấp cứu
          </Button>
        }
      />
      <Box sx={{ mt: -1.5, mb: 2, ml: 7 }}>
        <LoadChip h={h} now={now} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 2, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <SectionCard title="Thông tin chung">
            <InfoGrid
              items={[
                { label: 'Hạng bệnh viện', value: `${h.rank} · Sở Y tế TP.HCM` },
                { label: 'Đường dây cấp cứu', value: h.hotline },
                { label: 'Chuyên khoa tiếp nhận', value: h.capabilities.join(', ') },
                { label: 'Đầu mối', value: `Khoa Cấp cứu · ${h.contactName}` },
              ]}
            />
          </SectionCard>
          <SectionCard title="Cơ sở vật chất sẵn có">
            <DataTable
              rows={h.facilities}
              rowKey={(f) => f.id}
              columns={[
                { key: 'n', header: 'Hạng mục', render: (f) => f.name },
                { key: 'v', header: 'Hiện có', render: (f) => (f.available === null ? '—' : `${f.available} / ${f.total}`), width: 100 },
                { key: 's', header: 'Trạng thái', render: (f) => <StatusChip label={f.state === 'PAUSED' ? 'Tạm ngưng' : FACILITY_LEVEL[f.level].label} tone={f.state === 'PAUSED' ? 'neutral' : FACILITY_LEVEL[f.level].tone} />, width: 120 },
                { key: 'note', header: 'Ghi chú', render: (f) => (f.state === 'PAUSED' ? 'Bảo trì' : f.level === 'LOW' ? 'Gần hết' : '—') },
              ]}
            />
          </SectionCard>
        </Box>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <SectionCard title="Lịch sử tình trạng">
            <DataTable
              rows={h.reports.slice(0, 6)}
              rowKey={(r) => r.id}
              dense
              columns={[
                { key: 't', header: 'Thời gian', render: (r) => timeOf(r.at), width: 70 },
                { key: 's', header: 'Tình trạng', render: (r) => <StatusChip label={LOAD[r.load].label} tone={LOAD[r.load].tone} /> },
                { key: 'b', header: 'Người cập nhật', render: (r) => r.by },
              ]}
            />
          </SectionCard>
          <SectionCard title="Vị trí" meta={`${km(h.distanceKm)} từ trung tâm điều phối`} sx={{ height: 280 }} flush>
            <Box sx={{ flex: 1, minHeight: 200 }}>
              <MapView markers={[{ id: h.id, kind: 'hospital', position: h.location, label: h.name }]} minZoomSpan={260} />
            </Box>
          </SectionCard>
        </Box>
      </Box>
    </>
  )
}
