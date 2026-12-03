import type { Theme } from '@mui/material'

/** Colour pairs used by chips, badges and banners. Every status label maps to one tone. */
export type Tone =
  | 'success'
  | 'info'
  | 'onScene'
  | 'warning'
  | 'caution'
  | 'error'
  | 'neutral'
  | 'ai'
  | 'tertiary'

export function toneColors(theme: Theme, tone: Tone): { fg: string; bg: string } {
  const p = theme.palette
  switch (tone) {
    case 'success':
      return { fg: p.status.available.main, bg: p.status.available.container }
    case 'info':
      return { fg: p.status.dispatched.main, bg: p.status.dispatched.container }
    case 'onScene':
      return { fg: p.status.onScene.main, bg: p.status.onScene.container }
    case 'warning':
      return { fg: p.status.transporting.main, bg: p.status.transporting.container }
    case 'caution':
      return { fg: p.priority.p3.main, bg: p.priority.p3.container }
    case 'error':
      return { fg: p.priority.p1.main, bg: p.priority.p1.container }
    case 'ai':
      return { fg: p.ai.main, bg: p.ai.container }
    case 'tertiary':
      return { fg: p.tertiary.main, bg: p.tertiary.container }
    default:
      return { fg: p.status.offline.main, bg: p.surface.highest }
  }
}
