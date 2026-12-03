import { useEffect, useState } from 'react'
import { Box, Button, CircularProgress, FormControlLabel, IconButton, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material'
import type { Station } from '@/shared/api/types'
import { dateTimeOf } from '@/shared/lib/format'
import { Icon } from '@/shared/ui/Icon'
import { InfoGrid } from '@/shared/ui/InfoGrid'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SectionCard } from '@/shared/ui/SectionCard'
import { useSaveStation, useStationProfile } from '../api'

/** ST-10: master data is read-only; the station edits its contacts and operating status. */
export function StationProfilePage() {
  const { data: s } = useStationProfile()
  const save = useSaveStation()
  const [contacts, setContacts] = useState<Station['contacts']>([])
  const [status, setStatus] = useState<Station['status']>('ACTIVE')
  useEffect(() => {
    if (s) {
      setContacts(s.contacts)
      setStatus(s.status)
    }
  }, [s])
  if (!s) return <CircularProgress />
  const dirty = JSON.stringify(contacts) !== JSON.stringify(s.contacts) || status !== s.status
  return (
    <>
      <PageHeader
        title="Thông tin trạm"
        subtitle={`${s.name} · cập nhật lần cuối bởi ${s.updatedBy} lúc ${dateTimeOf(s.updatedAt)}`}
        actions={
          <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={!dirty || save.isPending} onClick={() => save.mutate({ contacts, status })}>
            Lưu thay đổi
          </Button>
        }
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
        <SectionCard title="Thông tin do Quản trị viên quản lý (chỉ xem)">
          <InfoGrid
            columns={1}
            items={[
              { label: 'Mã trạm', value: s.code },
              { label: 'Tên trạm', value: s.name },
              { label: 'Địa chỉ', value: s.address },
              { label: 'Vùng phục vụ', value: s.coverage },
            ]}
          />
        </SectionCard>
        <Stack spacing={2}>
          <SectionCard title="Liên hệ của trạm">
            <Stack spacing={1.5}>
              {contacts.map((c, i) => (
                <Stack key={i} direction="row" spacing={1}>
                  <TextField label="Nhãn" value={c.label} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} sx={{ width: 170 }} />
                  <TextField label="Giá trị" value={c.value} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} fullWidth />
                  <IconButton aria-label="Xoá" onClick={() => setContacts(contacts.filter((_, j) => j !== i))}>
                    <Icon name="delete" />
                  </IconButton>
                </Stack>
              ))}
              <Button startIcon={<Icon name="add" size={18} />} sx={{ alignSelf: 'flex-start' }} onClick={() => setContacts([...contacts, { label: '', value: '' }])}>
                Thêm liên hệ
              </Button>
            </Stack>
          </SectionCard>
          <SectionCard title="Tình trạng hoạt động toàn trạm">
            <RadioGroup value={status} onChange={(e) => setStatus(e.target.value as Station['status'])}>
              <FormControlLabel value="ACTIVE" control={<Radio />} label="Đang hoạt động — các đơn vị trong ca được đề xuất bình thường" />
              <FormControlLabel value="SUSPENDED" control={<Radio />} label="Tạm ngưng nhận lệnh (mất điện, ngập, sự cố cơ sở…)" />
            </RadioGroup>
            {status === 'SUSPENDED' && <Notice tone="error" sx={{ mt: 1 }}>Khi tạm ngưng, mọi đơn vị đang rảnh của trạm bị loại khỏi đề xuất của Điều phối viên. Đơn vị đang làm nhiệm vụ vẫn hoàn tất nhiệm vụ.</Notice>}
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
              Mọi thay đổi được ghi nhật ký kiểm tra.
            </Typography>
          </SectionCard>
        </Stack>
      </Box>
    </>
  )
}
