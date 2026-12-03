import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Box, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material'
import mapBase from '@/assets/map-base.svg'
import type { LatLng, UnitStatus } from '@/shared/api/types'
import { Icon } from './Icon'

// Schematic city map: the Figma base map (1200×900) stands for a fixed lat/lng box over central
// Ho Chi Minh City. Positions are projected linearly; a real tile map can replace this component
// later without changing callers.
const MAP_W = 1200
const MAP_H = 900
const BOX = { west: 106.595, east: 106.755, north: 10.855, south: 10.715 }

export const project = (p: LatLng) => ({
  x: ((p.lng - BOX.west) / (BOX.east - BOX.west)) * MAP_W,
  y: ((BOX.north - p.lat) / (BOX.north - BOX.south)) * MAP_H,
})

const unproject = (x: number, y: number): LatLng => ({
  lat: Math.round((BOX.north - (y / MAP_H) * (BOX.north - BOX.south)) * 1e6) / 1e6,
  lng: Math.round((BOX.west + (x / MAP_W) * (BOX.east - BOX.west)) * 1e6) / 1e6,
})

export type MapMarker = {
  id: string
  kind: 'unit' | 'incident' | 'hospital' | 'station'
  position: LatLng
  status?: UnitStatus
  /** Incident not yet dispatched: pulsing marker. */
  pulse?: boolean
  selected?: boolean
  stale?: boolean
  /** Not related to what the user is looking at: drawn faded. */
  dimmed?: boolean
  label?: string
  tooltip?: ReactNode
  onClick?: () => void
}

export type MapRoute = {
  id: string
  from: LatLng
  to: LatLng
  progress?: number
  tone?: 'scene' | 'hospital' | 'station' | 'alt'
  dimmed?: boolean
}

type Props = {
  markers: MapMarker[]
  routes?: MapRoute[]
  /** Points the initial view should contain. Defaults to every marker. */
  fit?: LatLng[]
  legend?: boolean
  controls?: boolean
  /** Extra overlay content (stat cards, banners) positioned by the caller. */
  children?: ReactNode
  minZoomSpan?: number
  /** Click on the map (not a drag) picks a point, e.g. the incident location at intake. */
  onPick?: (p: LatLng) => void
}

/** Unit colours: same hues as the status chips in lists (theme `status`). */
export const UNIT_COLOR: Record<UnitStatus, string> = {
  AVAILABLE: '#2E7D32',
  DISPATCHED: '#D35400',
  ON_SCENE: '#7B1FA2',
  TRANSPORTING: '#00838F',
  RETURNING: '#546E7A',
  AWAITING_CHECK: '#827717',
  FORCE_MAJEURE: '#212121',
  OFFLINE: '#9E9E9E',
}
const INCIDENT_COLOR = '#C62828'
/** Hospital: the usual road-sign symbol, a white H on a blue square. */
const HOSPITAL_COLOR = '#1565C0'
const STATION_COLOR = '#455A64'

const ROUTE_COLOR = {
  scene: UNIT_COLOR.DISPATCHED,
  hospital: UNIT_COLOR.TRANSPORTING,
  station: UNIT_COLOR.RETURNING,
  alt: '#74777F',
}

/**
 * The map symbol of one marker kind, used by the map and by its legend so both always match:
 * incident = red circle with the emergency sign, unit = circle in its state colour with an
 * ambulance, hospital = white H on a blue square, station = grey square with a house.
 */
export function MapSymbol({
  kind,
  status = 'AVAILABLE',
  size = 26,
  stale,
  ring,
}: {
  kind: MapMarker['kind']
  status?: UnitStatus
  size?: number
  stale?: boolean
  /** Extra emphasis (available units, the selected marker). */
  ring?: string
}) {
  const bg =
    kind === 'incident'
      ? INCIDENT_COLOR
      : kind === 'hospital'
        ? HOSPITAL_COLOR
        : kind === 'station'
          ? STATION_COLOR
          : stale
            ? UNIT_COLOR.OFFLINE
            : UNIT_COLOR[status]
  const square = kind === 'hospital' || kind === 'station'
  return (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: square ? `${Math.max(3, size / 7)}px` : '50%',
        bgcolor: bg,
        color: '#fff',
        border: `${size >= 22 ? 2 : 1.5}px solid #fff`,
        boxShadow: ring ?? '0 1px 3px rgba(0,0,0,.35)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      {kind === 'hospital' ? (
        <Box
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: size * 0.6,
            lineHeight: 1,
            fontFamily: 'Arial, sans-serif',
          }}
        >
          H
        </Box>
      ) : (
        <Icon
          name={kind === 'incident' ? 'emergency' : kind === 'station' ? 'home_work' : 'ambulance'}
          size={Math.round(size * 0.58)}
        />
      )}
    </Box>
  )
}

type View = { x: number; y: number; w: number; h: number }

function fitView(points: { x: number; y: number }[], aspect: number, minSpan: number): View {
  if (!points.length) {
    const w = Math.max(MAP_W, MAP_H / aspect)
    return { x: (MAP_W - w) / 2, y: (MAP_H - w * aspect) / 2, w, h: w * aspect }
  }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  let w = Math.max(minSpan, Math.max(...xs) - Math.min(...xs)) * 1.35 + 80
  let h = Math.max(minSpan * aspect, Math.max(...ys) - Math.min(...ys)) * 1.35 + 80
  if (h / w > aspect) w = h / aspect
  else h = w * aspect
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2
  // Keep the frame on the base map when it fits, so no blank edge shows.
  const clamp = (v: number, span: number, max: number) =>
    span <= max ? Math.min(Math.max(v, 0), max - span) : v
  return { x: clamp(cx - w / 2, w, MAP_W), y: clamp(cy - h / 2, h, MAP_H), w, h }
}

function Marker({ m, view }: { m: MapMarker; view: View }) {
  const p = project(m.position)
  const left = `${((p.x - view.x) / view.w) * 100}%`
  const top = `${((p.y - view.y) / view.h) * 100}%`
  const available = m.kind === 'unit' && m.status === 'AVAILABLE' && !m.stale
  // Available units are what the dispatcher looks for first: slightly larger, with a green halo.
  const size = m.kind === 'incident' ? 30 : m.kind === 'unit' ? (available ? 30 : 26) : 26
  const ring = m.selected
    ? '0 0 0 4px rgba(42,94,168,.35), 0 2px 4px rgba(0,0,0,.35)'
    : available
      ? '0 0 0 4px rgba(46,125,50,.28), 0 1px 3px rgba(0,0,0,.35)'
      : undefined
  const body = (
    <Box
      onClick={m.onClick}
      sx={{
        position: 'absolute',
        left,
        top,
        transform: 'translate(-50%, -50%)',
        zIndex: m.selected ? 5 : m.kind === 'unit' ? 3 : m.kind === 'incident' ? 4 : 2,
        cursor: m.onClick ? 'pointer' : 'default',
        opacity: m.dimmed ? 0.35 : 1,
        transition:
          m.kind === 'unit' ? 'left 1.8s linear, top 1.8s linear, opacity .2s' : 'opacity .2s',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      {(m.pulse || m.selected) && m.kind === 'incident' && (
        <Box
          sx={{
            position: 'absolute',
            top: size / 2,
            left: '50%',
            width: 64,
            height: 64,
            ml: '-32px',
            mt: '-32px',
            borderRadius: '50%',
            bgcolor: 'rgba(179,38,30,.22)',
            animation: m.pulse ? 'emerai-pulse 1.6s ease-out infinite' : undefined,
            '@keyframes emerai-pulse': {
              from: { transform: 'scale(.4)', opacity: 1 },
              to: { transform: 'scale(1.3)', opacity: 0 },
            },
          }}
        />
      )}
      <MapSymbol kind={m.kind} status={m.status} size={size} stale={m.stale} ring={ring} />
      {m.label && (
        <Box
          sx={{
            mt: 0.5,
            px: 0.75,
            py: 0.1,
            borderRadius: 1,
            fontSize: 10.5,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            bgcolor: m.stale ? '#2E3036' : m.kind === 'incident' ? '#fff' : 'rgba(255,255,255,.92)',
            color: m.stale ? '#fff' : m.kind === 'incident' ? '#B3261E' : '#191C20',
            boxShadow: '0 1px 2px rgba(0,0,0,.25)',
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
          }}
        >
          {m.stale && <Icon name="warning" size={12} />}
          {m.label}
        </Box>
      )}
    </Box>
  )
  return m.tooltip ? (
    <Tooltip title={m.tooltip} placement="top">
      {body}
    </Tooltip>
  ) : (
    body
  )
}

export function MapLegend() {
  const rows: { label: string; kind: MapMarker['kind']; status?: UnitStatus }[] = [
    { label: 'Xe sẵn sàng', kind: 'unit', status: 'AVAILABLE' },
    { label: 'Xe đang đến hiện trường', kind: 'unit', status: 'DISPATCHED' },
    { label: 'Xe tại hiện trường', kind: 'unit', status: 'ON_SCENE' },
    { label: 'Xe đang chuyển viện', kind: 'unit', status: 'TRANSPORTING' },
    { label: 'Xe về trạm', kind: 'unit', status: 'RETURNING' },
    { label: 'Sự cố', kind: 'incident' },
    { label: 'Bệnh viện', kind: 'hospital' },
    { label: 'Trạm', kind: 'station' },
  ]
  return (
    <Paper
      variant="elevation"
      elevation={1}
      sx={{ position: 'absolute', left: 12, bottom: 12, p: 1.25, zIndex: 6 }}
    >
      <Typography variant="caption" sx={{ fontWeight: 500 }} component="div">
        Chú giải
      </Typography>
      {rows.map((r) => (
        <Stack key={r.label} direction="row" spacing={1} sx={{ alignItems: 'center', mt: 0.5 }}>
          <MapSymbol kind={r.kind} status={r.status} size={16} />
          <Typography sx={{ fontSize: 11 }}>{r.label}</Typography>
        </Stack>
      ))}
    </Paper>
  )
}

export function MapView({
  markers,
  routes = [],
  fit,
  legend,
  controls = true,
  children,
  minZoomSpan = 160,
  onPick,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 800, h: 600 })
  const [view, setView] = useState<View | null>(null)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const aspect = size.h / size.w

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: Math.max(1, e.contentRect.width), h: Math.max(1, e.contentRect.height) }),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The view only re-fits when the set of focus points changes, not on every position update.
  const fitKey = fit
    ? fit.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join('|')
    : markers.map((m) => m.kind + m.id).join('|')
  const latest = useRef({ fit, markers })
  latest.current = { fit, markers }
  const auto = useMemo(
    () =>
      fitView(
        (latest.current.fit ?? latest.current.markers.map((m) => m.position)).map(project),
        aspect,
        minZoomSpan,
      ),
    [fitKey, aspect, minZoomSpan],
  )
  // Re-fit when the requested focus or the container shape changes; keep the user's pan otherwise.
  useEffect(() => setView(null), [fitKey, aspect])
  const v = view ?? auto

  const zoom = (f: number, cx = 0.5, cy = 0.5) =>
    setView(() => {
      const w = Math.min(MAP_W * 2, Math.max(120, v.w * f))
      const h = w * aspect
      return { x: v.x + (v.w - w) * cx, y: v.y + (v.h - h) * cy, w, h }
    })

  return (
    <Box
      ref={ref}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 160,
        overflow: 'hidden',
        bgcolor: 'map.land',
        touchAction: 'none',
        userSelect: 'none',
        cursor: drag.current ? 'grabbing' : onPick ? 'crosshair' : 'grab',
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        drag.current = { x: e.clientX, y: e.clientY, view: v }
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        const dx = ((e.clientX - d.x) / size.w) * d.view.w
        const dy = ((e.clientY - d.y) / size.h) * d.view.h
        setView({ ...d.view, x: d.view.x - dx, y: d.view.y - dy })
      }}
      onPointerUp={(e) => {
        const d = drag.current
        drag.current = null
        if (!onPick || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return
        const r = ref.current!.getBoundingClientRect()
        onPick(
          unproject(
            v.x + ((e.clientX - r.left) / r.width) * v.w,
            v.y + ((e.clientY - r.top) / r.height) * v.h,
          ),
        )
      }}
      onWheel={(e) => {
        const r = ref.current!.getBoundingClientRect()
        zoom(
          e.deltaY > 0 ? 1.15 : 0.87,
          (e.clientX - r.left) / r.width,
          (e.clientY - r.top) / r.height,
        )
      }}
    >
      <svg
        viewBox={`${v.x} ${v.y} ${v.w} ${v.h}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <image href={mapBase} x={0} y={0} width={MAP_W} height={MAP_H} />
        {routes.map((r) => {
          const a = project(r.from)
          const b = project(r.to)
          const mid = { x: b.x, y: a.y }
          const color = ROUTE_COLOR[r.tone ?? 'scene']
          const sw = Math.max(2.5, v.w / 260)
          return (
            <g key={r.id} opacity={r.dimmed ? 0.3 : 1}>
              <polyline
                points={`${a.x},${a.y} ${mid.x},${mid.y} ${b.x},${b.y}`}
                fill="none"
                stroke="#fff"
                strokeWidth={sw + 3}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={0.8}
              />
              <polyline
                points={`${a.x},${a.y} ${mid.x},${mid.y} ${b.x},${b.y}`}
                fill="none"
                stroke={color}
                strokeWidth={sw}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={
                  r.tone === 'alt' || r.tone === 'station' ? `${sw * 2} ${sw * 1.6}` : undefined
                }
              />
            </g>
          )
        })}
      </svg>
      {markers.map((m) => (
        <Marker key={m.kind + m.id} m={m} view={v} />
      ))}
      {controls && (
        <Stack spacing={1} sx={{ position: 'absolute', right: 12, top: 12, zIndex: 6 }}>
          {[
            ['add', 'Phóng to', () => zoom(0.75)],
            ['remove', 'Thu nhỏ', () => zoom(1.33)],
            ['my_location', 'Về vị trí ban đầu', () => setView(null)],
          ].map(([icon, label, fn]) => (
            <Tooltip key={icon as string} title={label as string} placement="left">
              <IconButton
                onClick={fn as () => void}
                sx={{
                  bgcolor: '#fff',
                  boxShadow: 1,
                  width: 36,
                  height: 36,
                  '&:hover': { bgcolor: '#f3f3fa' },
                }}
                aria-label={label as string}
              >
                <Icon name={icon as string} />
              </IconButton>
            </Tooltip>
          ))}
        </Stack>
      )}
      {legend && <MapLegend />}
      {children}
    </Box>
  )
}
