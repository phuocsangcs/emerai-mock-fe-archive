import { useState } from 'react'
import type { UnitStatus } from '@/shared/api/types'

export type LayerKey =
  | 'incidents'
  | 'available'
  | 'dispatched'
  | 'onScene'
  | 'transporting'
  | 'returning'
  | 'hospitals'
  | 'routes'
export type Layers = Record<LayerKey, boolean>

/** Layer a unit belongs to. Units under force majeure have none: they are always shown. */
export function unitLayer(s: UnitStatus): LayerKey | null {
  if (s === 'AVAILABLE') return 'available'
  if (s === 'DISPATCHED') return 'dispatched'
  if (s === 'ON_SCENE') return 'onScene'
  if (s === 'TRANSPORTING') return 'transporting'
  if (s === 'RETURNING' || s === 'AWAITING_CHECK') return 'returning'
  return null
}

// Hospitals start hidden: the dispatcher mostly needs incidents and units. The destination of the
// selected incident is shown regardless. Routes are not a layer: a route only means something
// between its two ends, so it is drawn for the selected incident only.
const DEFAULT: Layers = {
  incidents: true,
  available: true,
  dispatched: true,
  onScene: true,
  transporting: true,
  returning: true,
  hospitals: false,
  routes: true,
}
const KEY = 'emerai.console.layers'

function load(): { layers: Layers; open: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (v) return { layers: { ...DEFAULT, ...v.layers }, open: !!v.open }
  } catch {
    // Storage blocked or corrupt: use the defaults.
  }
  return { layers: DEFAULT, open: false }
}

/** Visible layers and whether the panel is expanded, remembered per browser. */
export function useMapLayers() {
  const [state, setState] = useState(load)
  const save = (next: typeof state) => {
    setState(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Not persisted; the choice still applies until reload.
    }
  }
  return {
    layers: state.layers,
    open: state.open,
    toggle: (k: LayerKey) => save({ ...state, layers: { ...state.layers, [k]: !state.layers[k] } }),
    /** Show or hide every layer at once. */
    setAll: (on: boolean) =>
      save({
        ...state,
        layers: Object.fromEntries(Object.keys(state.layers).map((k) => [k, on])) as Layers,
      }),
    setOpen: (open: boolean) => save({ ...state, open }),
  }
}
