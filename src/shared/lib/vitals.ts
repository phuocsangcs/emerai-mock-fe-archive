import type { Vitals } from '@/shared/api/types'
import { decimal } from './format'
import { AVPU } from './labels'

export type VitalValues = Omit<Vitals, 'at' | 'by'>

/** The six vital signs in display order, with the range that counts as abnormal. */
export const VITAL_FIELDS: {
  key: keyof VitalValues
  label: string
  unit: string
  bad: (v: VitalValues) => boolean
  fmt?: (v: VitalValues) => string
}[] = [
  {
    key: 'bp',
    label: 'Huyết áp',
    unit: 'mmHg',
    bad: (v) => Number(v.bp.split('/')[0]) < 90 || Number(v.bp.split('/')[0]) > 180,
  },
  { key: 'pulse', label: 'Mạch', unit: 'lần/phút', bad: (v) => v.pulse > 120 || v.pulse < 50 },
  { key: 'spo2', label: 'SpO₂', unit: '%', bad: (v) => v.spo2 < 92 },
  { key: 'rr', label: 'Nhịp thở', unit: 'lần/phút', bad: (v) => v.rr > 24 || v.rr < 10 },
  {
    key: 'avpu',
    label: 'Ý thức (AVPU)',
    unit: '',
    bad: (v) => v.avpu !== 'ALERT',
    fmt: (v) => AVPU[v.avpu] ?? '—',
  },
  {
    key: 'temp',
    label: 'Nhiệt độ',
    unit: '°C',
    bad: (v) => v.temp > 38.5 || v.temp < 35.5,
    fmt: (v) => decimal(v.temp),
  },
]
export const showVital = (f: (typeof VITAL_FIELDS)[number], v: VitalValues) =>
  f.fmt ? f.fmt(v) : String(v[f.key])
