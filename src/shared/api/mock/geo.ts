import type { LatLng, Route } from '../types'

/** Demo clock speed: travel happens this many times faster than the ETA shown to users. */
export const SIM_SPEED = Number(localStorage.getItem('emerai.simSpeed') ?? 8)

export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2
  // Road distance is longer than the straight line.
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.3
}

/** Rough urban travel time: 24 km/h average plus 1 minute to get moving. */
export const etaMinutes = (km: number) => Math.max(2, Math.round(km * 2.5 + 1))

/** Route drawn along the street grid: horizontal leg, then vertical leg. */
export const routePath = (from: LatLng, to: LatLng): LatLng[] => [from, { lat: from.lat, lng: to.lng }, to]

export function makeRoute(from: LatLng, to: LatLng, purpose: Route['purpose'], startedAt = new Date()): Route {
  const d = distanceKm(from, to)
  const eta = etaMinutes(d)
  return {
    from,
    to,
    purpose,
    startedAt: startedAt.toISOString(),
    distanceKm: Math.round(d * 10) / 10,
    etaMinutes: eta,
    durationSec: Math.round((eta * 60) / SIM_SPEED),
  }
}

export function routeProgress(route: Route, now = Date.now()) {
  return Math.min(1, Math.max(0, (now - Date.parse(route.startedAt)) / 1000 / route.durationSec))
}

/** Point along the grid path at fraction t of its length. */
export function pointAlong(path: LatLng[], t: number): LatLng {
  const segs = path.slice(1).map((p, i) => Math.hypot(p.lat - path[i].lat, p.lng - path[i].lng))
  const total = segs.reduce((a, b) => a + b, 0) || 1
  let left = t * total
  for (let i = 0; i < segs.length; i++) {
    if (left <= segs[i] || i === segs.length - 1) {
      const f = segs[i] ? Math.min(1, left / segs[i]) : 1
      return { lat: path[i].lat + (path[i + 1].lat - path[i].lat) * f, lng: path[i].lng + (path[i + 1].lng - path[i].lng) * f }
    }
    left -= segs[i]
  }
  return path[path.length - 1]
}

export const positionOnRoute = (route: Route, now = Date.now()) => pointAlong(routePath(route.from, route.to), routeProgress(route, now))

/** Remaining minutes as shown to users (real-time scale). */
export const remainingMinutes = (route: Route, now = Date.now()) => Math.ceil(route.etaMinutes * (1 - routeProgress(route, now)))

export const jitter = (p: LatLng, m = 0.004): LatLng => ({ lat: p.lat + (Math.random() - 0.5) * m, lng: p.lng + (Math.random() - 0.5) * m })
