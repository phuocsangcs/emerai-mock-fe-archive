import { useParams } from 'react-router'
import { Box, Button, CircularProgress, Stack } from '@mui/material'
import { dateOf, timeOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { MapView } from '@/shared/ui/MapView'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useAdminHospital, useSaveHospital } from '../api'
import { ACCOUNT_STATUS } from './UsersPage'

/** AD-10: one hospital: master data, capabilities, declared facilities (read-only), accounts, channel. */
export function AdminHospitalDetailPage() {
  const { hospitalId } = useParams()
  const { data: h } = useAdminHospital(hospitalId)
  const save = useSaveHospital()
  if (!h) return <CircularProgress />
  return (
    <>
      <PageHeader
        back="/admin/hospitals"
        title={
          <Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}>
            <span>{h.name}</span>
            <StatusChip label={h.rank} tone="info" />
            <StatusChip label={h.activation === 'ACTIVE' ? 'Đang tiếp nhận' : 'Chờ kích hoạt'} tone={h.activation === 'ACTIVE' ? 'success' : 'caution'} />
          </Stack>
        }
        subtitle={`${h.address} · ${h.accounts.length} tài khoản · danh mục cập nhật ${dateOf(h.updatedAt)} bởi ${h.updatedBy}`}
        actions={
          h.activation === 'PENDING' ? (
            <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={!h.accounts.length || save.isPending} onClick={() => save.mutate({ id: h.id, activation: 'ACTIVE' })}>
              Kích hoạt tiếp nhận
            </Button>
          ) : (
            <Button variant="outlined" startIcon={<Icon name="key" size={18} />} disabled={save.isPending} onClick={() => save.mutate({ id: h.id, issueToken: true })}>
              {h.updateChannel === 'API' ? 'Cấp lại token API' : 'Cấp token API'}
            </Button>
          )
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          <SectionCard title="Thông tin bệnh viện">
            <InfoGrid
              items={[
                { label: 'Địa chỉ', value: h.address },
                { label: 'Đường dây cấp cứu', value: h.hotline },
                { label: 'Toạ độ', value: `${h.location.lat.toFixed(4)}, ${h.location.lng.toFixed(4)}` },
                { label: 'Đầu mối', value: `Khoa Cấp cứu · ${h.contactName}` },
              ]}
            />
          </SectionCard>
          <SectionCard title="Chuyên khoa và năng lực tiếp nhận">
            <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
              {h.capabilities.map((c) => (
                <StatusChip key={c} label={c} tone="info" size="medium" />
              ))}
            </Stack>
          </SectionCard>
          <SectionCard title="Cơ sở vật chất · do bệnh viện khai báo (chỉ xem)">
            <DataTable
              bare
              rows={h.facilities}
              rowKey={(f) => f.id}
              columns={[
                { key: 'n', header: 'Hạng mục', render: (f) => f.name },
                { key: 't', header: 'Tổng số', render: (f) => f.total, width: 80 },
                { key: 'a', header: 'Số còn trống do bệnh viện báo', render: (f) => (f.available === null ? '—' : `${f.total === 1 && f.group === 'EQUIPMENT' ? (f.available ? 'Sẵn sàng' : 'Không') : f.available} · cập nhật ${timeOf(h.reportedAt)}`) },
              ]}
            />
          </SectionCard>
        </Stack>
        <Stack spacing={2}>
          <SectionCard title={`Tài khoản bệnh viện · ${h.accounts.length}`}>
            <DataTable
              bare
              dense
              rows={h.accounts}
              rowKey={(a) => a.id}
              empty="Chưa có tài khoản. Tạo tài khoản vai trò Nhân viên bệnh viện ở trang Tài khoản."
              columns={[
                { key: 'n', header: 'Họ tên', render: (a) => a.name },
                { key: 'p', header: 'Vị trí', render: (a) => a.position },
                { key: 's', header: '', render: (a) => <StatusChip label={ACCOUNT_STATUS[a.status].label} tone={ACCOUNT_STATUS[a.status].tone} />, width: 100 },
              ]}
            />
          </SectionCard>
          <SectionCard title="Nguồn cập nhật tình trạng">
            <InfoGrid
              columns={1}
              items={[
                { label: 'Kênh', value: h.updateChannel === 'API' ? 'Tích hợp API của bệnh viện' : 'Giao diện web (H-02)' },
                { label: 'Ngưỡng dữ liệu cũ', value: '15 phút (NFR 8)' },
                { label: 'Lần báo gần nhất', value: h.reportedAt ? `${dateOf(h.reportedAt) === dateOf(new Date().toISOString()) ? 'Hôm nay' : dateOf(h.reportedAt)} ${timeOf(h.reportedAt)}${h.stale ? ' · đã cũ' : ''}` : 'Chưa báo' },
                { label: 'Tích hợp API', value: h.updateChannel === 'API' ? `Token còn ${h.apiTokenDays} ngày` : 'Chưa cấp token' },
              ]}
            />
          </SectionCard>
          <SectionCard title="Vị trí" flush sx={{ height: 220 }}>
            <Box sx={{ flex: 1, minHeight: 160 }}>
              <MapView markers={[{ id: h.id, kind: 'hospital', position: h.location, label: h.name }]} minZoomSpan={300} controls={false} />
            </Box>
          </SectionCard>
        </Stack>
      </Box>
    </>
  )
}
