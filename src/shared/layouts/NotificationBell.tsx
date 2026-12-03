import { useState } from 'react'
import { Badge, Box, IconButton, ListItemText, Menu, MenuItem, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '@/shared/api/http'
import { ago } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'

type Item = { id: string; text: string; at: string; link: string; tone: 'error' | 'warning' | 'info' }

/** Bell with the items that need the user's attention (unassigned P1, new notices...). */
export function NotificationBell({ color = 'inherit' }: { color?: 'inherit' | 'default' }) {
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const { data = [] } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get<Item[]>('/notifications'), refetchInterval: 4000 })
  return (
    <>
      <IconButton color={color} aria-label={`Thông báo (${data.length})`} onClick={(e) => setAnchor(e.currentTarget)}>
        <Badge color="error" badgeContent={data.length} max={9}>
          <Icon name="notifications" size={24} />
        </Badge>
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { width: 360, maxHeight: 420 } } }}>
        <Typography variant="subtitle2" sx={{ px: 2, py: 1 }}>
          Thông báo
        </Typography>
        {data.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1.5 }}>
            Không có gì cần xử lý.
          </Typography>
        )}
        {data.map((n) => (
          <MenuItem
            key={n.id}
            onClick={() => {
              setAnchor(null)
              navigate(n.link)
            }}
            sx={{ gap: 1.5, alignItems: 'flex-start', whiteSpace: 'normal' }}
          >
            <Box sx={{ color: n.tone === 'error' ? 'error.main' : n.tone === 'warning' ? 'warning.main' : 'primary.main', pt: 0.25 }}>
              <Icon name={n.tone === 'info' ? 'chat' : 'warning'} size={18} />
            </Box>
            <ListItemText primary={n.text} secondary={ago(n.at)} slotProps={{ primary: { variant: 'body2' } }} />
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
