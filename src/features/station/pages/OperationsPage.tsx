import { useState } from 'react'
import { Box, Button, Checkbox, CircularProgress, FormControlLabel, IconButton, Paper, Radio, RadioGroup, Stack, Typography } from '@mui/material'
import type { UnitView } from '@/shared/api/views'
import { timeOf } from '@/shared/lib/format'
import { SLOT_LABEL, UNIT_STATUS } from '@/shared/lib/labels'
import { AppDialog } from '@/shared/ui/AppDialog'
import { DataTable } from '@/shared/ui/DataTable'
import { FilterChips } from '@/shared/ui/FilterChips'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { MapView } from '@/shared/ui/MapView'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useMarkReady, useOps, useResolve } from '../api'

const CHECKS = ['Đã kiểm tra xe (nhiên liệu, phanh, đèn còi)', 'Trang bị y tế hoạt động bình thường', 'Đã bổ sung vật tư, thuốc tiêu hao', 'Đã khử khuẩn khoang bệnh nhân']

function ReadyDialog({ unit, onClose }: { unit: UnitView; onClose: () => void }) {
  const [done, setDone] = useState<string[]>([])
  const ready = useMarkReady(onClose)
  return (
    <AppDialog
      open
      onClose={onClose}
      icon="fact_check"
      title={`Đánh dấu ${unit.code} sẵn sàng`}
      description={`Xe ${unit.plate} · ${unit.crewName} về trạm. Kiểm tra xe, trang bị, vật tư rồi đánh dấu sẵn sàng để nhận lệnh mới.`}
      confirmLabel="Xác nhận sẵn sàng"
      confirmIcon="check"
      confirmDisabled={done.length < CHECKS.length}
      busy={ready.isPending}
      onConfirm={() => ready.mutate(unit.id)}
      width={440}
    >
      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
          Đã kiểm tra
        </Typography>
        {CHECKS.map((c) => (
          <FormControlLabel key={c} sx={{ display: 'flex' }} control={<Checkbox checked={done.includes(c)} onChange={() => setDone((d) => (d.includes(c) ? d.filter((x) => x !== c) : [...d, c]))} />} label={<Typography variant="body2">{c}</Typography>} />
        ))}
      </Box>
      <Notice>Sau khi xác nhận, {unit.code} chuyển sang Sẵn sàng và được đề xuất lại khi còn trong ca và cả kíp đã vào ca.</Notice>
    </AppDialog>
  )
}

type F = 'all' | 'mission' | 'station'

/** ST-07 / ST-08: units of the station this shift, replacement requests and readiness checks. */
export function OperationsPage() {
  const { data } = useOps()
  const [f, setF] = useState<F>('all')
  const [map, setMap] = useState(false)
  const [check, setCheck] = useState<UnitView | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [closed, setClosed] = useState<string | null>(null)
  const r = data?.replacements.find((x) => x.id !== closed)
  const resolve = useResolve(() => setPick(null))
  if (!data) return <CircularProgress />
  const onMission = (u: UnitView) => !!u.order || ['DISPATCHED', 'ON_SCENE', 'TRANSPORTING', 'FORCE_MAJEURE'].includes(u.status)
  const units = data.units.filter((u) => f === 'all' || (f === 'mission' ? onMission(u) : !onMission(u)))
  const awaiting = data.units.filter((u) => u.status === 'AWAITING_CHECK' || u.status === 'OFFLINE')
  const choice = pick ?? r?.options[0]?.unitId ?? null
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: r ? 'minmax(0, 1fr) 320px' : '1fr', gap: 2, alignItems: 'start', flex: 1 }}>
      <Box>
        <PageHeader
          title="Điều hành trạm"
          subtitle={`${SLOT_LABEL[data.slot]} · ${data.units.filter((u) => u.onShift).length} đơn vị trong ca · ${data.replacements.length} yêu cầu thay xe chờ xử lý`}
          actions={
            <Button variant="contained" color="inherit" sx={{ bgcolor: 'container.primary', color: 'container.onPrimary' }} startIcon={<Icon name={map ? 'table' : 'map'} size={18} />} onClick={() => setMap(!map)}>
              {map ? 'Bảng đơn vị' : 'Bản đồ đơn vị'}
            </Button>
          }
        />
        {data.replacements.map((x) => (
          <Notice key={x.id} tone="error" icon="warning" sx={{ mb: 1.5 }} action={x.id === closed ? <Button size="small" onClick={() => setClosed(null)}>Mở</Button> : undefined}>
            {x.unitCode} ({x.plate}) báo bất khả kháng lúc {timeOf(x.at)} — cần cử đơn vị thay thế cho lệnh #{x.orderId} · sự cố #{x.incidentId} ({x.priority}).
          </Notice>
        ))}
        <Box sx={{ mb: 1.5 }}>
          <FilterChips
            value={f}
            onChange={setF}
            options={[
              { key: 'all', label: 'Tất cả', count: data.units.length },
              { key: 'mission', label: 'Đang nhiệm vụ', count: data.units.filter(onMission).length },
              { key: 'station', label: 'Tại trạm', count: data.units.filter((u) => !onMission(u)).length },
            ]}
          />
        </Box>
        {map ? (
          <Paper sx={{ height: 460, overflow: 'hidden' }}>
            <MapView markers={[{ id: data.station.id, kind: 'station', position: data.station.location, label: data.station.name }, ...units.map((u) => ({ id: u.id, kind: 'unit' as const, position: u.position, status: u.status, label: u.code }))]} legend />
          </Paper>
        ) : (
          <DataTable
            rows={units}
            rowKey={(u) => u.id}
            columns={[
              { key: 'c', header: 'Đơn vị', strong: true, render: (u) => u.code, width: 70 },
              { key: 'x', header: 'Xe · Kíp', render: (u) => `${u.plate} · ${u.crewName}` },
              { key: 'o', header: 'Lệnh hiện tại', render: (u) => (u.order ? `#${u.order.id} · sự cố #${u.order.incidentId}` : '—') },
              {
                key: 's',
                header: 'Trạng thái',
                width: 190,
                render: (u) => <StatusChip label={u.status === 'FORCE_MAJEURE' ? 'Bất khả kháng · chờ thay' : u.status === 'AVAILABLE' ? 'Sẵn sàng tại trạm' : UNIT_STATUS[u.status].label} tone={u.status === 'FORCE_MAJEURE' ? 'caution' : UNIT_STATUS[u.status].tone} />,
              },
              { key: 'p', header: 'Vị trí · cập nhật', render: (u) => `${u.positionLabel} · ${timeOf(u.positionAt)}`, width: 220 },
            ]}
          />
        )}
        {awaiting.map((u) => (
          <Notice
            key={u.id}
            sx={{ mt: 1.5 }}
            action={
              <Button size="small" startIcon={<Icon name="check_circle" size={16} />} onClick={() => setCheck(u)}>
                Kiểm tra & sẵn sàng
              </Button>
            }
          >
            {u.code} {u.status === 'OFFLINE' ? 'đang ngoại tuyến (xe hỏng / thay thế)' : `về trạm lúc ${timeOf(u.positionAt)}`}. Kiểm tra xe, trang bị, vật tư rồi đánh dấu sẵn sàng để nhận lệnh mới.
          </Notice>
        ))}
      </Box>
      {r && (
        <Paper variant="elevation" elevation={2} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5, position: 'sticky', top: 0 }}>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <Typography variant="h6" sx={{ flex: 1 }}>
              Yêu cầu thay xe · {r.unitCode}
            </Typography>
            <IconButton aria-label="Đóng" onClick={() => setClosed(r.id)}>
              <Icon name="close" />
            </IconButton>
          </Stack>
          <InfoGrid
            columns={1}
            items={[
              { label: 'Lý do', value: r.reason },
              { label: 'Vị trí hiện tại', value: r.locationLabel },
              { label: 'Lệnh gốc · sự cố', value: `#${r.orderId} · #${r.incidentId} · ${r.priority} · ${r.incidentTitle.toLowerCase()}` },
              { label: 'Bệnh nhân', value: r.patientLabel ?? 'Chưa gán cho xe' },
              { label: 'Cần hỗ trợ ngay', value: r.needsHelp ? 'Có' : 'Không' },
              { label: 'Người báo', value: `${r.by} ${timeOf(r.at)}` },
            ]}
          />
          <Typography variant="subtitle2" sx={{ fontWeight: 500 }}>
            Chọn đơn vị thay thế
          </Typography>
          {r.options.length === 0 && <Notice tone="error">Không còn đơn vị sẵn sàng trong ca. Liên hệ ĐPV để điều đơn vị trạm khác.</Notice>}
          <RadioGroup value={choice} onChange={(e) => setPick(e.target.value)}>
            {r.options.slice(0, 4).map((o) => (
              <FormControlLabel key={o.unitId} value={o.unitId} control={<Radio />} label={<Typography variant="body2">{o.code} · {o.plate} · khoảng {o.etaMinutes} phút tới vị trí{o.stationName !== data.station.name ? ` · ${o.stationName}` : ''}</Typography>} />
            ))}
          </RadioGroup>
          <Notice>Lệnh thay thế liên kết lệnh gốc #{r.orderId}. Đơn vị mới nhận thông tin sự cố và bệnh nhân (nếu đã gán); ĐPV được cập nhật.</Notice>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button variant="outlined" onClick={() => setClosed(r.id)}>
              Đóng
            </Button>
            <Button variant="contained" startIcon={<Icon name="send" size={18} />} disabled={!choice || resolve.isPending} onClick={() => resolve.mutate({ id: r.id, unitId: choice! })}>
              Ra lệnh thay thế
            </Button>
          </Stack>
        </Paper>
      )}
      {check && <ReadyDialog unit={check} onClose={() => setCheck(null)} />}
    </Box>
  )
}
