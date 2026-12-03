import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, CircularProgress, TextField } from '@mui/material'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { SpecialtyChips } from '@/shared/ui/HospitalChips'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useAdminHospitals, useSaveHospital } from '../api'

/** AD-09: receiving hospitals, their accounts and how they report status. */
export function HospitalsPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useAdminHospitals()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [v, setV] = useState({ name: '', address: '', district: '', rank: 'Hạng I', hotline: '', specialties: '' })
  const save = useSaveHospital(() => setAdding(false))
  const rows = data.filter((h) => !q || [h.name, ...h.specialties].some((x) => x.toLowerCase().includes(q.toLowerCase())))
  return (
    <>
      <PageHeader
        title="Bệnh viện tiếp nhận"
        subtitle={`${data.length} bệnh viện · danh mục, chuyên khoa và tài khoản bệnh viện do Quản trị viên quản lý`}
        actions={
          <>
            <SearchField value={q} onChange={setQ} placeholder="Tìm bệnh viện, chuyên khoa…" />
            <Button variant="contained" startIcon={<Icon name="add" size={18} />} onClick={() => setAdding(true)}>
              Thêm bệnh viện
            </Button>
          </>
        }
      />
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(h) => h.id}
          onRowClick={(h) => navigate(`/admin/hospitals/${h.id}`)}
          columns={[
            { key: 'n', header: 'Bệnh viện', strong: true, render: (h) => h.name },
            { key: 'r', header: 'Hạng', render: (h) => h.rank, width: 120 },
            { key: 'sp', header: 'Chuyên khoa tiếp nhận', render: (h) => <SpecialtyChips items={h.specialties} /> },
            { key: 'a', header: 'Tài khoản', render: (h) => h.accountCount || 'Chưa có', width: 90 },
            { key: 'c', header: 'Cập nhật tình trạng qua', render: (h) => (h.updateChannel === 'API' ? `API · token hết hạn sau ${h.apiTokenDays} ngày` : 'Giao diện web'), width: 220 },
            { key: 's', header: 'Trạng thái', render: (h) => <StatusChip label={h.activation === 'ACTIVE' ? 'Đang tiếp nhận' : 'Chờ kích hoạt'} tone={h.activation === 'ACTIVE' ? 'success' : 'caution'} />, width: 130 },
          ]}
        />
      )}
      <Notice sx={{ mt: 2 }}>Bệnh viện chỉ xuất hiện trong đề xuất khi đã có ít nhất một tài khoản và đã báo tình trạng tiếp nhận lần đầu.</Notice>
      <AppDialog
        open={adding}
        onClose={() => setAdding(false)}
        icon="local_hospital"
        title="Thêm bệnh viện tiếp nhận"
        confirmLabel="Thêm bệnh viện"
        confirmDisabled={!v.name || !v.address}
        busy={save.isPending}
        onConfirm={() => save.mutate({ ...v, specialties: v.specialties.split(',').map((x) => x.trim()).filter(Boolean) })}
        width={420}
      >
        <TextField label="Tên bệnh viện" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <TextField label="Địa chỉ" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
        <TextField label="Quận / huyện" value={v.district} onChange={(e) => setV({ ...v, district: e.target.value })} />
        <TextField label="Hạng" value={v.rank} onChange={(e) => setV({ ...v, rank: e.target.value })} />
        <TextField label="Đường dây cấp cứu" value={v.hotline} onChange={(e) => setV({ ...v, hotline: e.target.value })} />
        <TextField label="Chuyên khoa (phân cách bằng dấu phẩy)" value={v.specialties} onChange={(e) => setV({ ...v, specialties: e.target.value })} placeholder="Tim mạch, Đột quỵ" />
      </AppDialog>
    </>
  )
}
