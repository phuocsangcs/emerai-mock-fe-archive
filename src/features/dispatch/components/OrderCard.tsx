import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import type { OrderView } from '@/shared/api/views'
import { timeOf } from '@/shared/lib/format'
import { ORDER_STATUS } from '@/shared/lib/labels'
import { toneColors, type Tone } from '@/shared/ui/tones'

/** Status as a coloured dot and words, without a filled background: "● Đang đến". */
export function StateLabel({ label, tone }: { label: string; tone: Tone }) {
  return (
    <Stack
      direction="row"
      spacing={0.75}
      sx={(t) => ({ alignItems: 'center', color: toneColors(t, tone).fg, flexShrink: 0 })}
    >
      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }} />
      <Typography sx={{ fontSize: 12.5, fontWeight: 500, whiteSpace: 'nowrap' }}>
        {label}
      </Typography>
    </Stack>
  )
}

/**
 * Card frame shared by order and patient cards, so every card reads the same way:
 * line 1 the name and its status, then one line per kind of detail, then optional extras.
 */
export function InfoCard({
  name,
  aside,
  status,
  lines,
  children,
}: {
  name: ReactNode
  aside?: ReactNode
  status: ReactNode
  lines: (string | null | false | undefined)[]
  children?: ReactNode
}) {
  const shown = lines.filter(Boolean) as string[]
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 1,
        border: 1,
        borderColor: 'surface.highest',
        bgcolor: 'background.paper',
        minWidth: 0,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
          {name}
        </Typography>
        {aside}
        <Box sx={{ flex: 1 }} />
        {status}
      </Stack>
      {shown.map((l) => (
        <Typography
          key={l}
          variant="caption"
          color="text.secondary"
          component="div"
          sx={{ mt: 0.25 }}
          noWrap
          title={l}
        >
          {l}
        </Typography>
      ))}
      {children}
    </Box>
  )
}

const MOVING = ['EN_ROUTE', 'TRANSPORTING']

/**
 * One dispatch order. Line 2 is where the unit comes from and who it carries; line 3 is time and
 * destination; a progress bar follows while the unit is driving.
 */
export function OrderCard({
  o,
  replacedCode,
  action,
}: {
  o: OrderView
  replacedCode?: string
  action?: ReactNode
}) {
  const s = ORDER_STATUS[o.status]
  const moving = MOVING.includes(o.status) && o.progress !== null && o.progress < 1
  const time =
    o.status === 'SENT'
      ? `${o.acceptedBy.length}/3 thành viên đã xác nhận`
      : o.status === 'SUPERSEDED'
        ? `${o.reason ?? 'Đã được thay thế'}${o.completedAt ? ` · lúc ${timeOf(o.completedAt)}` : ''}`
        : moving && o.remainingMin !== null
          ? `Còn khoảng ${o.remainingMin} phút${o.status === 'TRANSPORTING' && o.hospitalName ? ` · đến ${o.hospitalName}` : ''}`
          : o.status === 'ON_SCENE'
            ? `Tới hiện trường lúc ${timeOf(o.arrivedAt)}`
            : o.status === 'AT_HOSPITAL'
              ? `Tại ${o.hospitalName ?? 'bệnh viện'}`
              : o.status === 'COMPLETED'
                ? `Hoàn tất lúc ${timeOf(o.completedAt)}`
                : null
  return (
    <InfoCard
      name={o.unitCode}
      aside={
        <Typography variant="caption" color="text.secondary" noWrap>
          {o.plate}
        </Typography>
      }
      status={<StateLabel label={s.label} tone={s.tone} />}
      lines={[
        [o.stationName, replacedCode && `thay ${replacedCode}`, o.patientLabel]
          .filter(Boolean)
          .join(' · '),
        time,
      ]}
    >
      {moving && (
        <Box sx={{ mt: 1, height: 4, borderRadius: 2, bgcolor: 'surface.highest' }}>
          <Box
            sx={{
              height: 4,
              borderRadius: 2,
              width: `${o.progress! * 100}%`,
              bgcolor: 'primary.main',
              transition: 'width 1s',
            }}
          />
        </Box>
      )}
      {action && <Box sx={{ mt: 1, display: 'flex', justifyContent: 'flex-end' }}>{action}</Box>}
    </InfoCard>
  )
}
