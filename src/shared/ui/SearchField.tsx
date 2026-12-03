import { InputBase, Box, type SxProps, type Theme } from '@mui/material'
import { Icon } from './Icon'

type Props = {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  width?: number | string
  sx?: SxProps<Theme>
}

/** Filled grey search box from the Figma top of list pages. */
export function SearchField({ value, onChange, placeholder = 'Tìm kiếm…', width = 224, sx }: Props) {
  return (
    <Box
      sx={[
        {
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1.5,
          height: 40,
          width,
          borderRadius: 1,
          bgcolor: 'surface.high',
          color: 'text.secondary',
          '&:focus-within': { outline: 2, outlineColor: 'primary.main' },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Icon name="search" size={20} />
      <InputBase
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        sx={{ flex: 1, fontSize: 13 }}
        inputProps={{ 'aria-label': placeholder }}
      />
      {value && (
        <Box
          component="button"
          type="button"
          onClick={() => onChange('')}
          aria-label="Xoá tìm kiếm"
          sx={{ border: 0, bgcolor: 'transparent', p: 0, cursor: 'pointer', color: 'inherit', display: 'flex' }}
        >
          <Icon name="close" size={18} />
        </Box>
      )}
    </Box>
  )
}
