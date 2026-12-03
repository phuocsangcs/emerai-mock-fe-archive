import { useState } from 'react'
import { Box, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography } from '@mui/material'
import type { NoticeView } from '@/shared/api/views'
import { dateOf, timeOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { PriorityChip } from '@/shared/ui/PriorityChip'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useHistory } from '../api'

/** H-04: past notices (read-only), including withdrawn ones with their reason (FR 6.7). */
export function HistoryPage() {
  const [q, setQ] = useState('')
  const { data = [], isLoading } = useHistory(q)
  const [view, setView] = useState<NoticeView | null>(null)
  const today = dateOf(new Date().toISOString())
  const when = (iso: string | null) => (iso ? (dateOf(iso) === today ? timeOf(iso) : `Hôm qua ${timeOf(iso)}`) : '—')
  return (
    <>
      <PageHeader title="Lịch sử thông báo tiếp nhận" subtitle={`30 ngày gần nhất · ${data.length} thông báo · bấm một dòng để xem lại thông báo (chỉ xem)`} actions={<SearchField value={q} onChange={setQ} placeholder="Tìm mã sự cố, biển số xe…" width={260} />} />
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={data}
          rowKey={(n) => n.id}
          onRowClick={setView}
          columns={[
            { key: 'id', header: 'Mã sự cố', strong: true, render: (n) => `#${n.incidentId}`, width: 100 },
            { key: 'p', header: 'Ưu tiên', render: (n) => <PriorityChip level={n.priority} />, width: 100 },
            { key: 's', header: 'Tóm tắt', render: (n) => n.patientLabel },
            { key: 'x', header: 'Xe · phụ trách', render: (n) => `${n.plate} · ${n.crewLead.replace(/^BS\. (.*) (\S+)$/, 'BS. $2')}`, width: 190 },
            { key: 't', header: 'Gửi lúc', render: (n) => when(n.sentAt), width: 110 },
            { key: 'o', header: 'Tiếp nhận · bàn giao', render: (n) => `${timeOf(n.openedAt)} · ${n.handedOverAt ? timeOf(n.handedOverAt) : '—'}`, width: 140 },
            { key: 'r', header: 'Kết quả', render: (n) => <StatusChip label={n.outcomeLabel} tone={n.status === 'HANDED_OVER' ? 'success' : 'neutral'} />, width: 260 },
          ]}
        />
      )}
      <Notice sx={{ mt: 2 }}>Thông báo bị rút khi bác sĩ kíp xe đổi bệnh viện vẫn được giữ ở đây kèm lý do (FR 6.7), để khoa Cấp cứu biết vì sao bệnh nhân không đến.</Notice>
      <Dialog open={!!view} onClose={() => setView(null)} maxWidth="sm" fullWidth>
        {view && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PriorityChip level={view.priority} />
              <Box sx={{ flex: 1 }}>#{view.incidentId} · {view.patientLabel}</Box>
              <IconButton aria-label="Đóng" onClick={() => setView(null)}>
                <Icon name="close" />
              </IconButton>
            </DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                <InfoGrid
                  items={[
                    { label: 'Tóm tắt', value: view.summary, span: 2 },
                    { label: 'Xe · kíp', value: `${view.plate} · ${view.crewLead}` },
                    { label: 'Kết quả', value: view.outcomeLabel },
                    { label: 'Gửi lúc', value: when(view.sentAt) },
                    { label: 'Tiếp nhận · bàn giao', value: `${timeOf(view.openedAt)} · ${view.handedOverAt ? timeOf(view.handedOverAt) : '—'}` },
                  ]}
                />
                {view.messages.length > 0 && (
                  <Box>
                    <Typography variant="subtitle2">Trao đổi</Typography>
                    {view.messages.map((m) => (
                      <Typography key={m.id} variant="body2">
                        {timeOf(m.at)} · {m.author}: {m.text}
                      </Typography>
                    ))}
                  </Box>
                )}
              </Stack>
            </DialogContent>
          </>
        )}
      </Dialog>
    </>
  )
}
