import { ButtonBase, Stack } from '@mui/material'
import { Icon } from './Icon'

export type FilterOption<K extends string> = { key: K; label: string; count?: number }

type Props<K extends string> = {
  options: FilterOption<K>[]
  value: K
  onChange: (k: K) => void
  size?: 'small' | 'medium'
}

/** Single-select filter chips "Tất cả · 12 | Chưa điều xe · 3". The selected one shows a check. */
export function FilterChips<K extends string>({ options, value, onChange, size = 'medium' }: Props<K>) {
  return (
    <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.key === value
        return (
          <ButtonBase
            key={o.key}
            onClick={() => onChange(o.key)}
            aria-pressed={on}
            sx={{
              height: size === 'small' ? 28 : 32,
              px: 1.5,
              gap: 0.75,
              borderRadius: 1,
              border: 1,
              borderColor: on ? 'transparent' : 'divider',
              bgcolor: on ? 'container.secondary' : 'transparent',
              color: on ? 'container.onSecondary' : 'text.secondary',
              fontSize: 13,
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {on && <Icon name="check" size={16} />}
            {o.count === undefined ? o.label : `${o.label} · ${o.count}`}
          </ButtonBase>
        )
      })}
    </Stack>
  )
}
