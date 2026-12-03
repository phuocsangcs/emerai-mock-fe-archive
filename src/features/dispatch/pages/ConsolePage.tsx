import { useEffect, useMemo, useState } from 'react'
import {
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Divider,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { useNavigate } from 'react-router'
import type { LatLng, Priority } from '@/shared/api/types'
import type { DashboardData, HospitalView, IncidentSummary, UnitView } from '@/shared/api/views'
import { useNow } from '@/shared/api/useLastSync'
import { ORDER_STATUS } from '@/shared/lib/labels'
import { Icon } from '@/shared/ui/Icon'
import { MapView, type MapMarker, type MapRoute } from '@/shared/ui/MapView'
import { Notice } from '@/shared/ui/Notice'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { SearchField } from '@/shared/ui/SearchField'
import { useDashboard, useIncident, useUnitOptions } from '../api'
import { callerOf } from '../text'
import { CancelDialog } from '../components/CancelDialog'
import { DispatchDialog } from '../components/DispatchDialog'
import { UnitPicker } from '../components/UnitPicker'
import { basicAnswers } from '@/shared/lib/caseFacts'
import { complaintName } from '@/shared/lib/triage'
import { MapLayers } from '../components/MapLayers'
import { OrderCard } from '../components/OrderCard'
import { unitLayer, useMapLayers } from '../components/layerState'

// Minutes a call may wait for a unit before its timer turns red. Working values, to be confirmed
// with the 115 centre's targets.
const DISPATCH_TARGET_MIN: Record<Priority, number> = { P1: 2, P2: 3, P3: 5, P4: 10 }

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000))
const minutesText = (m: number) =>
  m < 1 ? 'dưới 1 phút' : m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ ${m % 60} phút`

const samePlace = (a: LatLng, b: LatLng) =>
  Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lng - b.lng) < 1e-4

/** Hospital a unit is driving to, matched by the end of its route. */
const destinationOf = (u: UnitView, hospitals: HospitalView[]) =>
  u.route?.purpose === 'HOSPITAL'
    ? hospitals.find((h) => samePlace(h.location, u.route!.to))
    : undefined

/**
 * "U-L đang đến", "U-H đang chuyển viện → BV Đa khoa Bình Minh". Only states, no countdown: a row
 * changes when an order changes state (an event), not every few seconds, so a queue of many cases
 * stays cheap to keep current once updates are pushed by the server. The countdown lives in the
 * detail of the one case being looked at.
 */
function unitLine(u: UnitView, hospitals: HospitalView[]) {
  const status = u.order!.status
  const dest =
    status === 'TRANSPORTING' || status === 'AT_HOSPITAL' ? destinationOf(u, hospitals) : undefined
  return `${u.code} ${ORDER_STATUS[status].label.toLowerCase()}${dest ? ` → ${dest.name}` : ''}`
}

type Row = {
  i: IncidentSummary
  units: UnitView[]
  /**
   * null when the case runs on its own. Otherwise it needs the dispatcher: '' for the plain case of
   * a unit still to send (the group title says so), or the extra problem to read.
   */
  need: string | null
  /** Replacement made by a station after force majeure. */
  note: string | null
}

function rowsOf(data: DashboardData): Row[] {
  return data.incidents.map((i) => {
    const units = data.units.filter((u) => u.order?.incidentId === i.id)
    const stuck = units.filter((u) => u.status === 'FORCE_MAJEURE')
    const need =
      i.phase === 'AWAITING_CLOSE'
        ? 'Mọi xe đã hoàn tất · cần đóng ca'
        : i.phase === 'AWAITING_DISPATCH'
          ? i.priority === 'P4'
            ? 'Tư vấn qua điện thoại, chưa đóng ca'
            : i.statusLine.includes('chờ xe trống')
              ? 'Không còn xe trống'
              : ''
          : stuck.length
            ? `${stuck.map((u) => u.code).join(', ')} báo bất khả kháng · cần xe thay`
            : null
    const alert = data.alerts.find((a) => a.incidentId === i.id)
    return {
      i,
      units: units.filter((u) => u.status !== 'FORCE_MAJEURE'),
      need,
      note: alert ? alert.text.replace(/ · #\S+$/, '') : null,
    }
  })
}

function IncidentCard({
  row,
  now,
  hospitals,
  onClick,
  onHover,
}: {
  row: Row
  now: number
  hospitals: HospitalView[]
  onClick: () => void
  onHover: (on: boolean) => void
}) {
  const { i, units, need, note } = row
  const waiting = i.phase === 'AWAITING_DISPATCH'
  const min = minutesSince(i.createdAt, now)
  const late = waiting && min >= DISPATCH_TARGET_MIN[i.priority]
  return (
    <ButtonBase
      onClick={onClick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      sx={{
        display: 'block',
        textAlign: 'left',
        width: '100%',
        py: 1.25,
        pl: 1.5,
        pr: 1.5,
        borderRadius: 1,
        border: 1,
        borderColor: 'surface.highest',
        bgcolor: 'background.paper',
        '&:hover, &.Mui-focusVisible': { bgcolor: 'surface.low' },
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <PriorityChip level={i.priority} />
        {i.patientCount > 1 && (
          <Tooltip title="Số bệnh nhân ước tính">
            <Stack
              direction="row"
              spacing={0.25}
              sx={{ alignItems: 'center', color: 'text.secondary' }}
            >
              <Icon name="group" size={15} />
              <Typography variant="caption">{i.patientCount}</Typography>
            </Stack>
          </Tooltip>
        )}
        <Box sx={{ flex: 1 }} />
        <Tooltip
          title={
            waiting
              ? 'Thời gian chờ xe, tính từ lúc nhận cuộc gọi'
              : 'Thời gian từ lúc nhận cuộc gọi'
          }
        >
          <Stack
            direction="row"
            spacing={0.5}
            sx={{ alignItems: 'center', color: late ? 'error.main' : 'text.secondary' }}
          >
            <Icon name="schedule" size={14} />
            <Typography variant="caption" sx={{ fontWeight: late ? 700 : 400 }}>
              {waiting ? `chờ ${minutesText(min)}` : minutesText(min)}
            </Typography>
          </Stack>
        </Tooltip>
      </Stack>
      <Typography variant="subtitle2" sx={{ mt: 0.5, fontWeight: 500 }}>
        {i.title}
      </Typography>
      <Stack
        direction="row"
        spacing={0.5}
        sx={{ alignItems: 'center', color: 'text.secondary', mt: 0.25 }}
      >
        <Icon name="location_on" size={14} />
        <Typography variant="caption" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {i.address}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.disabled', flexShrink: 0 }}>
          #{i.id}
        </Typography>
      </Stack>
      <Box sx={{ mt: 0.75 }}>
        {need && (
          <Typography
            variant="caption"
            component="div"
            sx={{ color: 'error.main', fontWeight: 700 }}
          >
            {need}
          </Typography>
        )}
        {units.slice(0, 2).map((u) => (
          <Typography key={u.id} variant="caption" component="div" noWrap>
            {unitLine(u, hospitals)}
          </Typography>
        ))}
        {units.length > 2 && (
          <Typography variant="caption" component="div" color="text.secondary">
            và {units.length - 2} xe khác
          </Typography>
        )}
        {note && (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'primary.main' }}>
            <Icon name="swap_horiz" size={14} />
            <Typography variant="caption" noWrap>
              {note}
            </Typography>
          </Stack>
        )}
      </Box>
    </ButtonBase>
  )
}

function GroupTitle({ label, count, tone }: { label: string; count: number; tone?: 'error' }) {
  return (
    <Typography
      sx={{
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: 0.4,
        textTransform: 'uppercase',
        color: tone && count ? 'error.main' : 'text.secondary',
        mt: 0.5,
      }}
    >
      {label} · {count}
    </Typography>
  )
}

/** Left column, list mode: what needs the dispatcher first, then what is running. */
function Queue({
  rows,
  now,
  hospitals,
  onSelect,
  onHover,
}: {
  rows: Row[]
  now: number
  hospitals: HospitalView[]
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
}) {
  const [q, setQ] = useState('')
  const shown = rows.filter(
    ({ i }) =>
      !q ||
      [i.id, i.title, i.address, i.callerPhone].some((s) =>
        s.toLowerCase().includes(q.toLowerCase()),
      ),
  )
  const needs = shown.filter((r) => r.need !== null)
  const running = shown.filter((r) => r.need === null)
  const card = (r: Row) => (
    <IncidentCard
      key={r.i.id}
      row={r}
      now={now}
      hospitals={hospitals}
      onClick={() => onSelect(r.i.id)}
      onHover={(on) => onHover(on ? r.i.id : null)}
    />
  )
  return (
    <Stack sx={{ height: '100%', minHeight: 0, p: 2, gap: 1.25 }}>
      <SearchField
        value={q}
        onChange={setQ}
        placeholder="Tìm mã sự cố, địa chỉ, số điện thoại…"
        width="100%"
      />
      <Stack spacing={1} sx={{ overflow: 'auto', flex: 1, mx: -0.5, px: 0.5, pb: 1 }}>
        {!rows.length ? (
          <Stack
            sx={{ alignItems: 'center', color: 'text.secondary', py: 6, textAlign: 'center' }}
            spacing={1}
          >
            <Icon name="task_alt" size={40} />
            <Typography variant="body2">
              Không có sự cố đang mở. Cuộc gọi mới được ghi ở mục Tiếp nhận.
            </Typography>
          </Stack>
        ) : (
          <>
            <GroupTitle label="Cần xử lý" count={needs.length} tone="error" />
            {needs.map(card)}
            {!needs.length && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
                {q ? 'Không có ca phù hợp.' : 'Không có ca nào đang chờ điều phối viên.'}
              </Typography>
            )}
            <GroupTitle label="Đang thực hiện" count={running.length} />
            {running.map(card)}
            {!running.length && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
                {q ? 'Không có ca phù hợp.' : 'Chưa có ca nào đang chạy.'}
              </Typography>
            )}
          </>
        )}
      </Stack>
    </Stack>
  )
}

/** Left column, detail mode: one incident and the next action for it. */
function IncidentPanel({ id, onBack }: { id: string; onBack: () => void }) {
  const navigate = useNavigate()
  const detail = useIncident(id)
  const inc = detail.data?.incident
  const advice = inc?.priority === 'P4' && inc.phase === 'AWAITING_DISPATCH'
  const waiting = inc?.phase === 'AWAITING_DISPATCH' && !advice
  const options = useUnitOptions(id, !!inc && inc.status === 'OPEN' && !advice)
  const [picked, setPicked] = useState<string[] | null>(null)
  const [dispatchOpen, setDispatchOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const header = (
    <Stack
      direction="row"
      sx={{ alignItems: 'center', px: 1, py: 0.75, borderBottom: 1, borderColor: 'surface.high' }}
    >
      <Button
        size="small"
        startIcon={<Icon name="arrow_back" size={18} />}
        onClick={onBack}
        sx={{ color: 'text.secondary' }}
      >
        Danh sách sự cố
      </Button>
      <Box sx={{ flex: 1 }} />
      {inc && (
        <IconButton
          size="small"
          aria-label="Thao tác khác"
          onClick={(e) => setMenu(e.currentTarget)}
        >
          <Icon name="more_vert" size={20} />
        </IconButton>
      )}
    </Stack>
  )
  if (!inc)
    return (
      <Stack sx={{ height: '100%' }}>
        {header}
        <CircularProgress sx={{ m: 'auto' }} />
      </Stack>
    )
  const sel = picked ?? (options.data?.[0] ? [options.data[0].unitId] : [])
  const toggle = (u: string) =>
    setPicked(sel.includes(u) ? sel.filter((x) => x !== u) : [...sel, u])
  const active = detail.data!.orders.filter(
    (o) => !['COMPLETED', 'SUPERSEDED', 'CANCELLED'].includes(o.status),
  )
  const triage = [complaintName(inc.complaintCode), basicAnswers(inc)].filter(Boolean).join(' · ')
  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      {header}
      <Box sx={{ flex: 1, overflow: 'auto', p: 2 }}>
        <Typography variant="h6">{inc.title}</Typography>
        <Stack spacing={0.75} sx={{ mt: 1.25, color: 'text.secondary' }}>
          <Stack direction="row" spacing={1}>
            <Icon name="location_on" size={18} />
            <Typography variant="body2">{inc.address}</Typography>
          </Stack>
          {triage && (
            <Stack direction="row" spacing={1}>
              <Icon name="medical_information" size={18} />
              <Typography variant="body2">{triage}</Typography>
            </Stack>
          )}
          <Stack direction="row" spacing={1}>
            <Icon name="group" size={18} />
            <Typography variant="body2">Ước tính {inc.estimatedPatients} bệnh nhân</Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Icon name="call" size={18} />
            <Typography variant="body2">{callerOf(inc)}</Typography>
          </Stack>
        </Stack>
        <Divider sx={{ my: 2 }} />
        {advice ? (
          <Notice tone="info" icon="support_agent">
            Mức Tư vấn: không xuất xe. Tư vấn qua điện thoại rồi đóng ca.
          </Notice>
        ) : waiting ? (
          <>
            <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
              Chọn đơn vị điều động
            </Typography>
            <UnitPicker options={options.data} selected={sel} onToggle={toggle} />
          </>
        ) : (
          <>
            <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
              Xe đang làm nhiệm vụ · {active.length}
            </Typography>
            <Stack spacing={1}>
              {active.map((o) => (
                <OrderCard key={o.id} o={o} />
              ))}
              {!active.length && (
                <Typography variant="body2" color="text.secondary">
                  Mọi lệnh đã kết thúc. Mở chi tiết để đóng sự cố.
                </Typography>
              )}
            </Stack>
          </>
        )}
      </Box>
      <Stack spacing={1} sx={{ p: 2, borderTop: 1, borderColor: 'surface.high' }}>
        {advice ? (
          <Button
            variant="contained"
            size="large"
            startIcon={<Icon name="task_alt" size={18} />}
            onClick={() => navigate(`/dispatch/incidents/${inc.id}`)}
          >
            Đóng ca: đã tư vấn…
          </Button>
        ) : waiting ? (
          <Button
            variant="contained"
            size="large"
            startIcon={<Icon name="send" size={18} />}
            disabled={!sel.length}
            onClick={() => setDispatchOpen(true)}
          >
            Tạo lệnh điều động{sel.length > 1 ? ` (${sel.length} xe)` : ''}…
          </Button>
        ) : (
          <Button
            variant="contained"
            size="large"
            startIcon={<Icon name="add" size={18} />}
            onClick={() => setDispatchOpen(true)}
          >
            Thêm đơn vị…
          </Button>
        )}
        <Button
          variant="outlined"
          startIcon={<Icon name="description" size={18} />}
          onClick={() => navigate(`/dispatch/incidents/${inc.id}`)}
        >
          Mở chi tiết sự cố
        </Button>
      </Stack>
      <Menu
        anchorEl={menu}
        open={!!menu}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem
          onClick={() => {
            setMenu(null)
            setCancelOpen(true)
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'inherit' }}>
            <Icon name="cancel" size={20} />
          </ListItemIcon>
          Huỷ sự cố…
        </MenuItem>
      </Menu>
      <DispatchDialog
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
        incident={inc}
        preselected={waiting ? sel : undefined}
        onDone={() => setPicked(null)}
      />
      <CancelDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        incidentId={inc.id}
        activeUnits={inc.activeUnits}
        onDone={onBack}
      />
    </Stack>
  )
}

function FleetChip({ stats }: { stats: DashboardData['stats'] }) {
  const none = stats.available === 0
  const warn = !none && stats.emptyStations > 0
  return (
    <Tooltip title="Đơn vị sẵn sàng trên tổng số đơn vị đang trong ca">
      <Paper
        elevation={1}
        sx={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 6,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          height: 34,
          px: 1.25,
          fontSize: 12.5,
          fontWeight: 500,
          bgcolor: none ? 'container.error' : 'background.paper',
          color: none ? 'error.main' : 'text.primary',
        }}
      >
        <Icon name="ambulance" size={18} />
        Xe sẵn sàng {stats.available}/{stats.total}
        {stats.emptyStations > 0 && (
          <Box component="span" sx={{ color: warn ? 'priority.p2.main' : 'inherit' }}>
            · {stats.emptyStations} trạm hết xe
          </Box>
        )}
      </Paper>
    </Tooltip>
  )
}

const routeOf = (u: UnitView, dimmed: boolean): MapRoute | null =>
  u.route && (u.progress ?? 1) < 1
    ? {
        id: u.id,
        from: u.position,
        to: u.route.to,
        tone:
          u.route.purpose === 'SCENE'
            ? 'scene'
            : u.route.purpose === 'HOSPITAL'
              ? 'hospital'
              : 'station',
        dimmed,
      }
    : null

/**
 * D-01: the left column holds either the case queue or one selected incident; the map takes the
 * rest of the screen.
 */
export function ConsolePage() {
  const { data, isLoading } = useDashboard()
  const now = useNow()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const mapLayers = useMapLayers()
  const { layers } = mapLayers
  const selected = selectedId ? data?.incidents.find((i) => i.id === selectedId) : undefined
  const options = useUnitOptions(selected?.phase === 'AWAITING_DISPATCH' ? selected.id : null)
  const rows = useMemo(() => (data ? rowsOf(data) : []), [data])

  // Esc goes back to the list, unless a dialog or menu is open (it closes itself first).
  useEffect(() => {
    if (!selectedId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.MuiModal-root')) setSelectedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  if (isLoading || !data) return <CircularProgress sx={{ m: 'auto' }} />

  const focusId = selected?.id ?? hoverId
  const focusUnits = data.units.filter(
    (u) =>
      (focusId && u.order?.incidentId === focusId) ||
      (selected && options.data?.slice(0, 3).some((o) => o.unitId === u.id)),
  )
  const focusUnitIds = new Set(focusUnits.map((u) => u.id))
  const destIds = new Set(
    focusUnits.map((u) => destinationOf(u, data.hospitals)?.id).filter(Boolean),
  )

  const markers: MapMarker[] = [
    ...data.hospitals
      .filter((h) => layers.hospitals || destIds.has(h.id))
      .map((h) => ({
        id: h.id,
        kind: 'hospital' as const,
        position: h.location,
        tooltip: h.name,
        dimmed: !!selected && !destIds.has(h.id),
        label: destIds.has(h.id) ? h.name : undefined,
      })),
    ...data.incidents
      .filter((i) => layers.incidents || i.id === focusId)
      .map((i) => ({
        id: i.id,
        kind: 'incident' as const,
        position: i.location,
        pulse: i.phase === 'AWAITING_DISPATCH',
        selected: i.id === focusId,
        dimmed: !!selected && i.id !== selected.id,
        label: i.id === focusId ? `#${i.id}` : undefined,
        tooltip: `#${i.id} · ${i.title}`,
        onClick: () => setSelectedId(i.id),
      })),
    ...data.units
      .filter((u) => u.status !== 'OFFLINE' || u.order)
      .filter((u) => {
        const layer = unitLayer(u.status)
        return !layer || layers[layer] || focusUnitIds.has(u.id)
      })
      .map((u) => {
        const ageSec = Math.round((now - Date.parse(u.positionAt)) / 1000)
        const stale = ageSec > 40 && u.status !== 'AVAILABLE' && u.status !== 'AWAITING_CHECK'
        const focus = focusUnitIds.has(u.id)
        return {
          id: u.id,
          kind: 'unit' as const,
          position: u.position,
          status: u.status,
          stale,
          dimmed: !!selected && !focus,
          label: focus ? (stale ? `${u.code} · vị trí cũ ${ageSec} giây` : u.code) : undefined,
          tooltip: `${u.code} · ${u.plate} · ${u.stationName}${stale ? ` · vị trí cũ ${ageSec} giây` : ''}`,
          onClick: u.order ? () => setSelectedId(u.order!.incidentId) : undefined,
        }
      }),
  ]
  const routes = data.units
    .filter((u) => focusUnitIds.has(u.id))
    .map((u) => routeOf(u, !!selected && !focusUnitIds.has(u.id)))
    .filter(Boolean) as MapRoute[]
  // Without a selection, frame the open incidents and hospitals (fixed points), so units moving or
  // layers being switched do not re-centre the map.
  const fit = selected
    ? [selected.location, ...focusUnits.map((u) => u.position)]
    : [...data.incidents, ...data.hospitals].map((x) => x.location)

  return (
    <Box sx={{ mx: -3, my: -2.5, flex: 1, display: 'flex', minHeight: 0 }}>
      <Box
        sx={{
          width: 360,
          flexShrink: 0,
          borderRight: 1,
          borderColor: 'surface.high',
          bgcolor: 'background.paper',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {selected ? (
          <IncidentPanel key={selected.id} id={selected.id} onBack={() => setSelectedId(null)} />
        ) : (
          <Queue
            rows={rows}
            now={now}
            hospitals={data.hospitals}
            onSelect={(id) => {
              setHoverId(null)
              setSelectedId(id)
            }}
            onHover={setHoverId}
          />
        )}
      </Box>
      <Box sx={{ flex: 1, position: 'relative', minWidth: 0 }}>
        <MapView markers={markers} routes={routes} fit={fit} minZoomSpan={520}>
          <FleetChip stats={data.stats} />
          <MapLayers {...mapLayers} />
        </MapView>
      </Box>
    </Box>
  )
}
