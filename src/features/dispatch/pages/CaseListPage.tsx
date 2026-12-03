import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, CircularProgress } from '@mui/material'
import type { IncidentSummary } from '@/shared/api/views'
import { dateOf, timeOf } from '@/shared/lib/format'
import { PHASE } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { PageHeader } from '@/shared/ui/PageHeader'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useIncidents } from '../api'

type F = 'all' | 'active' | 'waiting' | 'closed' | 'cancelled'
const match: Record<F, (i: IncidentSummary) => boolean> = {
  all: () => true,
  active: (i) => ['DISPATCHED', 'ON_SCENE', 'TRANSPORTING'].includes(i.phase),
  waiting: (i) => i.phase === 'AWAITING_DISPATCH',
  closed: (i) => i.phase === 'CLOSED',
  cancelled: (i) => i.phase === 'CANCELLED',
}

/** D-05: every incident of the day, filterable; a row opens D-03. */
export function CaseListPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useIncidents()
  const [f, setF] = useState<F>('all')
  const [q, setQ] = useState('')
  const rows = useMemo(() => data.filter(match[f]).filter((i) => !q || [i.id, i.title, i.address, i.callerPhone].some((s) => s.toLowerCase().includes(q.toLowerCase()))), [data, f, q])
  const today = dateOf(new Date().toISOString())
  return (
    <>
      <PageHeader
        title="Danh sách sự cố"
        subtitle={`${data.length} sự cố · ${data.filter(match.active).length} đang xử lý · bấm một dòng để mở chi tiết sự cố`}
        actions={<SearchField value={q} onChange={setQ} placeholder="Tìm mã sự cố, địa chỉ, số điện thoại…" width={260} />}
      />
      <Box sx={{ mb: 2 }}>
        <FilterChips
          value={f}
          onChange={setF}
          options={[
            { key: 'all', label: 'Tất cả', count: data.length },
            { key: 'active', label: 'Đang xử lý', count: data.filter(match.active).length },
            { key: 'waiting', label: 'Chờ điều xe', count: data.filter(match.waiting).length },
            { key: 'closed', label: 'Đã đóng', count: data.filter(match.closed).length },
            { key: 'cancelled', label: 'Đã huỷ', count: data.filter(match.cancelled).length },
          ]}
        />
      </Box>
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(i) => i.id}
          onRowClick={(i) => navigate(`/dispatch/incidents/${i.id}`)}
          columns={[
            { key: 'id', header: 'Mã sự cố', strong: true, render: (i) => `#${i.id}`, width: 100 },
            { key: 'p', header: 'Ưu tiên', render: (i) => <PriorityChip level={i.priority} />, width: 120 },
            { key: 'title', header: 'Lý do', render: (i) => i.title },
            { key: 'addr', header: 'Địa điểm', render: (i) => i.address },
            { key: 'status', header: 'Trạng thái', render: (i) => <StatusChip label={PHASE[i.phase].label} tone={PHASE[i.phase].tone} dot={!['CLOSED', 'CANCELLED', 'AWAITING_DISPATCH'].includes(i.phase)} />, width: 170 },
            { key: 'orders', header: 'Lệnh điều động', render: (i) => (i.orderCount ? `${i.orderCount} lệnh · ${i.activeUnits.length > 1 ? i.activeUnits.join(', ') : (i.plates[0] ?? '')}` : '—'), width: 180 },
            { key: 'at', header: 'Tiếp nhận', render: (i) => (dateOf(i.createdAt) === today ? timeOf(i.createdAt) : `${dateOf(i.createdAt).slice(0, 5)} ${timeOf(i.createdAt)}`), width: 100 },
          ]}
        />
      )}
    </>
  )
}
