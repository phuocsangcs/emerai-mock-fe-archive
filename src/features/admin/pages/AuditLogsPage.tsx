import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Box, Button, CircularProgress, MenuItem, Stack, TextField } from '@mui/material'
import type { AuditRecord } from '@/shared/api/types'
import { dateOf } from '@/shared/lib/format'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useToast } from '@/shared/ui/toast'
import { useAudit } from '../api'

const CATEGORY: Record<AuditRecord['category'], string> = { AUTH: 'Xác thực', ACCOUNT: 'Tài khoản', CASE: 'Sự cố', DISPATCH: 'Điều xe', HOSPITAL: 'Bệnh viện', RESOURCE: 'Nguồn lực', PATIENT: 'Hồ sơ bệnh nhân' }
const RESULT = { SUCCESS: { label: 'Thành công', tone: 'success' }, FAIL: { label: 'Thất bại', tone: 'error' }, WARN: { label: 'Cảnh báo', tone: 'caution' } } as const

/** AD-02: append-only audit log of authentication events and important actions (FR 7.3, 7.4). */
export function AuditLogsPage() {
  const [params] = useSearchParams()
  const toast = useToast()
  const [category, setCategory] = useState('')
  const [result, setResult] = useState('')
  const [q, setQ] = useState(params.get('q') ?? '')
  const { data, isLoading } = useAudit(category, q, result)
  const today = dateOf(new Date().toISOString())
  const exportCsv = () => {
    const rows = data?.rows ?? []
    const csv = ['Thời gian,Người dùng,Loại,Sự kiện,Đối tượng,IP,Kết quả', ...rows.map((r) => [new Date(r.at).toLocaleString('vi-VN'), r.actor, CATEGORY[r.category], r.action, `"${r.target.replace(/"/g, "'")}"`, r.ip, RESULT[r.result].label].join(','))].join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    Object.assign(document.createElement('a'), { href: url, download: 'nhat-ky-kiem-tra.csv' }).click()
    URL.revokeObjectURL(url)
    toast(`Đã xuất ${rows.length} sự kiện`)
  }
  return (
    <>
      <PageHeader
        title="Nhật ký kiểm tra"
        subtitle="Sự kiện xác thực và thao tác quan trọng · chỉ ghi thêm (FR 7.3, 7.4)"
        actions={
          <Button variant="outlined" startIcon={<Icon name="download" size={18} />} onClick={exportCsv}>
            Xuất CSV
          </Button>
        }
      />
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, alignItems: 'center' }}>
        <SearchField value={q} onChange={setQ} placeholder="Tìm người dùng, sự kiện, đối tượng…" width={280} />
        <TextField select label="Loại sự kiện" value={category} onChange={(e) => setCategory(e.target.value)} sx={{ width: 190 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {Object.entries(CATEGORY).map(([k, v]) => (
            <MenuItem key={k} value={k}>
              {v}
            </MenuItem>
          ))}
        </TextField>
        <TextField select label="Kết quả" value={result} onChange={(e) => setResult(e.target.value)} sx={{ width: 150 }}>
          <MenuItem value="">Tất cả</MenuItem>
          {Object.entries(RESULT).map(([k, v]) => (
            <MenuItem key={k} value={k}>
              {v.label}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flex: 1 }} />
        <StatusChip label={`${(data?.total ?? 0).toLocaleString('vi-VN')} sự kiện`} />
      </Stack>
      {isLoading ? (
        <CircularProgress />
      ) : (
        <DataTable
          rows={data?.rows ?? []}
          rowKey={(r) => r.id}
          dense
          columns={[
            { key: 't', header: 'Thời gian', render: (r) => (dateOf(r.at) === today ? new Date(r.at).toLocaleTimeString('vi-VN') : new Date(r.at).toLocaleString('vi-VN')), width: 150 },
            { key: 'u', header: 'Người dùng', render: (r) => r.actor, width: 170 },
            { key: 'e', header: 'Sự kiện', strong: true, render: (r) => r.action, width: 200 },
            { key: 'o', header: 'Đối tượng / chi tiết', render: (r) => r.target },
            { key: 'i', header: 'IP', render: (r) => r.ip, width: 120 },
            { key: 'r', header: 'Kết quả', render: (r) => <StatusChip label={RESULT[r.result].label} tone={RESULT[r.result].tone} />, width: 110 },
          ]}
        />
      )}
    </>
  )
}
