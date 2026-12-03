import { Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { timeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { StatCard } from '@/shared/ui/StatCard'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useToast } from '@/shared/ui/toast'
import { useHealth } from '../api'

const ICON: Record<string, string> = { Backend: 'dns', Realtime: 'sync_alt', Routing: 'route', Geocoding: 'location_on', 'AI Intake': 'mic', 'AI Triage': 'wand_stars', 'Web Push': 'notifications', PostgreSQL: 'bolt' }

function Spark({ values, bad }: { values: number[]; bad: boolean }) {
  const max = Math.max(...values)
  return (
    <Stack direction="row" spacing={0.25} sx={{ alignItems: 'flex-end', height: 20, width: 90 }} aria-hidden>
      {values.slice(-12).map((v, i) => (
        <Box key={i} sx={{ flex: 1, height: `${Math.max(15, (v / max) * 100)}%`, bgcolor: bad ? 'warning.main' : 'container.primary', borderRadius: 0.25 }} />
      ))}
    </Stack>
  )
}

/** AD-03: service availability, data sources, notifications and AI services (FR 7.5). */
export function HealthPage() {
  const { data } = useHealth()
  const toast = useToast()
  if (!data) return <CircularProgress />
  const degraded = data.services.filter((s) => s.status !== 'UP')
  return (
    <>
      <PageHeader
        title="Giám sát hệ thống"
        subtitle="Tính sẵn sàng dịch vụ, nguồn dữ liệu, gửi thông báo và dịch vụ AI (FR 7.5)"
        actions={
          <>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <Icon name="sync" size={16} />
              <Typography variant="caption">Tự làm mới mỗi 10 giây</Typography>
            </Stack>
            <Button variant="outlined" startIcon={<Icon name="open_in_new" size={18} />} onClick={() => toast('Grafana chưa cấu hình trong bản demo', 'info')}>
              Mở Grafana
            </Button>
          </>
        }
      />
      {degraded.map((s) => (
        <Notice key={s.name} tone="caution" sx={{ mb: 2 }}>
          {degraded.length} dịch vụ suy giảm: {s.name} p95 = {s.p95}, gần ngưỡng 10 s. Hệ thống vẫn cho phép nhập tay (NFR 7).
        </Notice>
      ))}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.5, mb: 2 }}>
        <StatCard width="auto" label="Dịch vụ hoạt động" value={`${data.services.filter((s) => s.status === 'UP').length}/${data.services.length}`} hint={`${degraded.length} suy giảm`} />
        <StatCard width="auto" label="Độ trễ API p95" value="212 ms" hint="mục tiêu ≤ 500 ms" />
        <StatCard width="auto" label="Thông báo đã gửi" value="99,2%" hint="3 đang chờ gửi lại" />
        <StatCard width="auto" label="Xe gửi GPS" value={data.sources[0].detail.split(' ')[0] + ' xe'} hint="cập nhật liên tục" />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 2, alignItems: 'start' }}>
        <SectionCard title="Dịch vụ" meta="p95 · 24 giờ qua" flush>
          {data.services.map((s) => {
            const bad = s.status !== 'UP'
            return (
              <Stack key={s.name} direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2, py: 1.25, borderTop: 1, borderColor: 'surface.high', bgcolor: bad ? 'priority.p3.container' : undefined }}>
                <Icon name={ICON[Object.keys(ICON).find((k) => s.name.startsWith(k)) ?? ''] ?? 'dns'} size={18} color="#2A5EA8" />
                <Typography sx={{ flex: 1, fontSize: 14 }}>{s.name}</Typography>
                <Spark values={s.series} bad={bad} />
                <Typography variant="body2" sx={{ width: 64 }}>
                  {s.p95}
                </Typography>
                <StatusChip label={bad ? 'Suy giảm' : 'Hoạt động'} tone={bad ? 'error' : 'success'} />
              </Stack>
            )
          })}
        </SectionCard>
        <Stack spacing={2}>
          <SectionCard title="Nguồn dữ liệu">
            <Stack spacing={1.5}>
              {data.sources.map((s) => (
                <Stack key={s.name} direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <Icon name={s.name.includes('GPS') ? 'ambulance' : s.name.includes('bệnh viện') ? 'local_hospital' : 'map'} size={18} color={s.status === 'UP' ? '#44474E' : '#964A00'} />
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2">{s.name}</Typography>
                    <Typography variant="caption" sx={{ color: s.status === 'UP' ? 'text.secondary' : 'warning.main' }}>
                      {s.detail}
                    </Typography>
                  </Box>
                  <Icon name={s.status === 'UP' ? 'check_circle' : 'warning'} size={18} color={s.status === 'UP' ? '#2E6B30' : '#964A00'} />
                </Stack>
              ))}
            </Stack>
          </SectionCard>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
              Sự kiện gần đây
            </Typography>
            <Stack spacing={1}>
              {data.events.map((e) => (
                <Stack key={e.at} direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                  <Typography variant="caption" sx={{ color: 'primary.main', width: 36 }}>
                    {timeOf(e.at)}
                  </Typography>
                  <Typography variant="caption" sx={{ flex: 1 }}>
                    {e.text}
                  </Typography>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: e.level === 'WARN' ? 'warning.main' : 'success.main' }} />
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>
    </>
  )
}
