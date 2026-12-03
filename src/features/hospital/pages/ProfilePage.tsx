import { useEffect, useState } from 'react'
import { Box, Button, CircularProgress, IconButton, Stack, TextField } from '@mui/material'
import type { Hospital } from '@/shared/api/types'
import { dateTimeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { useProfile, useSaveContacts } from '../api'

/** H-05: master data is read-only (admin-managed); the emergency department edits its contacts. */
export function ProfilePage() {
  const { data: h } = useProfile()
  const save = useSaveContacts()
  const [contacts, setContacts] = useState<Hospital['contacts']>([])
  useEffect(() => h && setContacts(h.contacts), [h])
  if (!h) return <CircularProgress />
  const dirty = JSON.stringify(contacts) !== JSON.stringify(h.contacts)
  return (
    <>
      <PageHeader
        title="Thông tin bệnh viện"
        subtitle={`${h.name} · cập nhật liên hệ lần cuối bởi ${h.updatedBy} lúc ${dateTimeOf(h.updatedAt).slice(0, 5)} ${dateTimeOf(h.updatedAt).slice(-5)}`}
        actions={
          <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={!dirty || save.isPending || contacts.some((c) => !c.label.trim() || !c.value.trim())} onClick={() => save.mutate(contacts)}>
            Lưu thay đổi
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <SectionCard title="Thông tin do Quản trị viên quản lý (chỉ xem)">
          <InfoGrid
            columns={1}
            items={[
              { label: 'Mã cơ sở', value: h.code },
              { label: 'Tên bệnh viện', value: h.name },
              { label: 'Địa chỉ', value: h.address },
              { label: 'Hạng · cổng tiếp nhận', value: `${h.rank} · ${h.gate}` },
              { label: 'Chuyên khoa tiếp nhận', value: h.capabilities.join(', ') },
            ]}
          />
        </SectionCard>
        <SectionCard title="Liên hệ của khoa Cấp cứu">
          <Notice sx={{ mb: 2 }}>Điều phối viên và kíp xe thấy các số liên hệ này ở trang bệnh viện và trong thông báo tiếp nhận để gọi khi cần. Tình trạng quá tải cập nhật ở trang Tình trạng.</Notice>
          <Stack spacing={1.5}>
            {contacts.map((c, i) => (
              <Stack key={i} direction="row" spacing={1}>
                <TextField label="Nhãn" value={c.label} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} sx={{ width: 200 }} />
                <TextField label="Số điện thoại / người liên hệ" value={c.value} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} fullWidth />
                <IconButton aria-label="Xoá liên hệ" onClick={() => setContacts(contacts.filter((_, j) => j !== i))}>
                  <Icon name="delete" />
                </IconButton>
              </Stack>
            ))}
            <Button startIcon={<Icon name="add" size={18} />} onClick={() => setContacts([...contacts, { label: '', value: '' }])} sx={{ alignSelf: 'flex-start' }}>
              Thêm liên hệ
            </Button>
          </Stack>
        </SectionCard>
      </Box>
    </>
  )
}
