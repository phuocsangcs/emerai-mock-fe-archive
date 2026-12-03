import { useMemo, useState } from 'react'
import { Box, CircularProgress, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import type { UnitStatus } from '@/shared/api/types'
import { useNow } from '@/shared/api/useLastSync'
import { ago } from '@/shared/lib/format'
import { UNIT_STATUS } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Icon } from '@/shared/ui/Icon'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useFleet } from '../api'

type F = 'all' | UnitStatus
const FILTERS: F[] = ['all', 'AVAILABLE', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING', 'RETURNING', 'OFFLINE']

/** D-04: every unit on duty with its station, crew, live status and position age. */
export function FleetPage() {
  const { data, isLoading } = useFleet()
  const now = useNow()
  const [f, setF] = useState<F>('all')
  const [q, setQ] = useState('')
  const units = useMemo(() => data?.units ?? [], [data])
  const rows = units.filter((u) => (f === 'all' || u.status === f || (f === 'OFFLINE' && ['OFFLINE', 'FORCE_MAJEURE', 'AWAITING_CHECK'].includes(u.status)))).filter((u) => !q || [u.plate, u.stationName, u.code, ...u.members.map((m) => m.name)].some((s) => s.toLowerCase().includes(q.toLowerCase())))
  if (isLoading || !data) return <CircularProgress />
  const count = (s: F) => units.filter((u) => u.status === s || (s === 'OFFLINE' && ['OFFLINE', 'FORCE_MAJEURE', 'AWAITING_CHECK'].includes(u.status))).length
  return (
    <>
      <PageHeader
        title="Đơn vị & trạm"
        subtitle={`${units.length} đơn vị đang trực · ${data.stations.length} trạm vệ tinh · cập nhật thời gian thực`}
        actions={<SearchField value={q} onChange={setQ} placeholder="Tìm biển số, trạm, nhân sự…" width={260} />}
      />
      <Box sx={{ mb: 2 }}>
        <FilterChips value={f} onChange={setF} options={FILTERS.map((k) => ({ key: k, label: k === 'all' ? 'Tất cả' : k === 'OFFLINE' ? 'Ngoại tuyến / chờ' : UNIT_STATUS[k].label, count: k === 'all' ? units.length : count(k) }))} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 260px', gap: 2, alignItems: 'start' }}>
        <DataTable
          rows={rows}
          rowKey={(u) => u.id}
          columns={[
            { key: 'plate', header: 'Đơn vị · xe', strong: true, render: (u) => `${u.code} · ${u.plate}`, width: 150 },
            { key: 'st', header: 'Trạm', render: (u) => u.stationName },
            { key: 'type', header: 'Loại', render: (u) => u.type, width: 60 },
            { key: 'status', header: 'Trạng thái', render: (u) => <StatusChip label={UNIT_STATUS[u.status].label} tone={UNIT_STATUS[u.status].tone} dot />, width: 180 },
            { key: 'order', header: 'Nhiệm vụ', render: (u) => (u.order ? `#${u.order.incidentId} · ${u.order.priority}` : '—'), width: 110 },
            { key: 'crew', header: 'Kíp trực', render: (u) => u.members.map((m) => m.short).join(' · ') },
            {
              key: 'pos',
              header: 'Vị trí',
              width: 130,
              render: (u) => {
                const age = (now - Date.parse(u.positionAt)) / 1000
                const stale = age > 40 && !['AVAILABLE', 'AWAITING_CHECK', 'OFFLINE'].includes(u.status)
                return (
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: stale ? 'warning.main' : 'text.secondary', fontSize: 12 }}>
                    {stale && <Icon name="warning" size={14} />}
                    <span>{ago(u.positionAt, now)}</span>
                  </Stack>
                )
              },
            },
          ]}
        />
        <Stack spacing={1}>
          <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
            Trạm vệ tinh
          </Typography>
          {data.stations.map((s) => (
            <Paper key={s.id} sx={{ p: 1.5, display: 'flex', gap: 1.5, alignItems: 'center' }}>
              <Box sx={{ color: s.available ? 'primary.main' : 'warning.main' }}>
                <Icon name="home_work" size={24} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {s.name}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <LinearProgress variant="determinate" value={s.units ? (s.available / s.units) * 100 : 0} color={s.available ? 'success' : 'warning'} sx={{ flex: 1, height: 4, borderRadius: 2 }} />
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {s.available}/{s.units} sẵn sàng
                  </Typography>
                </Stack>
              </Box>
              <StatusChip label={s.status === 'SUSPENDED' ? 'Tạm ngưng' : s.available ? 'Hoạt động' : 'Hết đơn vị'} tone={s.status === 'SUSPENDED' ? 'neutral' : s.available ? 'success' : 'warning'} />
            </Paper>
          ))}
        </Stack>
      </Box>
    </>
  )
}
