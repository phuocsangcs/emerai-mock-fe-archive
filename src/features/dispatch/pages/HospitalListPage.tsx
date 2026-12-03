import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, CircularProgress } from '@mui/material'
import type { HospitalView } from '@/shared/api/views'
import { useNow } from '@/shared/api/useLastSync'
import { ago } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { LoadChip, SpecialtyChips } from '@/shared/ui/HospitalChips'
import { useHospitals } from '../api'

type F = 'all' | 'NORMAL' | 'BUSY' | 'OVERLOADED' | 'stale'
const match: Record<F, (h: HospitalView) => boolean> = { all: () => true, NORMAL: (h) => h.load === 'NORMAL', BUSY: (h) => h.load === 'BUSY', OVERLOADED: (h) => h.load === 'OVERLOADED' || h.load === 'SUSPENDED', stale: (h) => h.stale }

/** D-06: receiving hospitals with the reception status each hospital reports itself. */
export function HospitalListPage() {
  const navigate = useNavigate()
  const { data = [], isLoading } = useHospitals()
  const now = useNow(5000)
  const [f, setF] = useState<F>('all')
  const [q, setQ] = useState('')
  const rows = useMemo(() => data.filter(match[f]).filter((h) => !q || [h.name, h.district, ...h.specialties].some((s) => s.toLowerCase().includes(q.toLowerCase()))), [data, f, q])
  return (
    <>
      <PageHeader title="Bệnh viện" subtitle={`${data.length} bệnh viện tiếp nhận · tình trạng do bệnh viện tự cập nhật (FR 6.6)`} actions={<SearchField value={q} onChange={setQ} placeholder="Tìm bệnh viện, chuyên khoa…" width={260} />} />
      <Box sx={{ mb: 2 }}>
        <FilterChips
          value={f}
          onChange={setF}
          options={[
            { key: 'all', label: 'Tất cả', count: data.length },
            { key: 'NORMAL', label: 'Nhận bình thường', count: data.filter(match.NORMAL).length },
            { key: 'BUSY', label: 'Hạn chế', count: data.filter(match.BUSY).length },
            { key: 'OVERLOADED', label: 'Quá tải', count: data.filter(match.OVERLOADED).length },
            { key: 'stale', label: 'Dữ liệu cũ', count: data.filter(match.stale).length },
          ]}
        />
      </Box>
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={rows}
          rowKey={(h) => h.id}
          onRowClick={(h) => navigate(`/dispatch/hospitals/${h.id}`)}
          columns={[
            { key: 'name', header: 'Bệnh viện', strong: true, render: (h) => h.name },
            { key: 'sp', header: 'Chuyên khoa', render: (h) => <SpecialtyChips items={h.specialties} /> },
            { key: 'beds', header: 'Giường HSCC trống', render: (h) => (h.icuBeds ? `${h.icuBeds.available} / ${h.icuBeds.total}` : '—'), width: 140 },
            { key: 'load', header: 'Tình trạng', render: (h) => <LoadChip h={h} now={now} />, width: 170 },
            { key: 'at', header: 'Cập nhật', render: (h) => ago(h.reportedAt, now), width: 120 },
            { key: 'district', header: 'Khu vực', render: (h) => h.district, width: 120 },
          ]}
        />
      )}
      <Notice sx={{ mt: 2 }}>Tình trạng cập nhật quá 15 phút được đánh dấu “dữ liệu cũ” (NFR 8). Bấm một dòng để xem cơ sở vật chất và lịch sử tình trạng.</Notice>
    </>
  )
}
