import { Avatar } from '@mui/material'
import { initials } from '@/shared/lib/format'

/** Initials avatar on the primary container colour ("TH"). */
export function UserAvatar({ name, size = 32, inverse }: { name: string; size?: number; inverse?: boolean }) {
  return (
    <Avatar
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        fontWeight: 500,
        bgcolor: inverse ? 'rgba(255,255,255,.85)' : 'container.primary',
        color: 'container.onPrimary',
      }}
    >
      {initials(name)}
    </Avatar>
  )
}
