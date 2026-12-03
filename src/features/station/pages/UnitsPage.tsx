import { useState } from 'react'
import { Box, Button, CircularProgress, IconButton, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material'
import { UNIT_STATUS, AMBULANCE_TYPE } from '@/shared/lib/labels'
import { DataTable } from '@/shared/ui/DataTable'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { StatusChip } from '@/shared/ui/StatusChip'
import { useAmbulances, useCrews, usePairUnit, useUnits, useUnpairUnit } from '../api'

/** ST-09: a unit = one ready ambulance + one complete crew. */
export function UnitsPage() {
  const units = useUnits()
  const ambulances = useAmbulances()
  const crews = useCrews()
  const [pairing, setPairing] = useState(false)
  const [amb, setAmb] = useState('')
  const [crew, setCrew] = useState('')
  const pair = usePairUnit(() => {
    setPairing(false)
    setAmb('')
    setCrew('')
  })
  const unpair = useUnpairUnit()
  if (!units.data) return <CircularProgress />
  const freeAmb = (ambulances.data ?? []).filter((a) => a.readiness === 'READY' && !a.unitCode)
  const freeCrews = (crews.data ?? []).filter((c) => c.complete && !c.unitCode)
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: pairing ? 'minmax(0, 1fr) 320px' : '1fr', gap: 2, alignItems: 'start' }}>
      <Box>
        <PageHeader
          title="Đơn vị xe"
          subtitle={`Mỗi đơn vị = 1 xe sẵn sàng + 1 kíp đủ 3 vai trò · ${units.data.length} đơn vị`}
          actions={
            <Button variant="contained" startIcon={<Icon name="link" size={18} />} onClick={() => setPairing(true)}>
              Ghép đơn vị
            </Button>
          }
        />
        <DataTable
          rows={units.data}
          rowKey={(u) => u.id}
          columns={[
            { key: 'c', header: 'Đơn vị', strong: true, render: (u) => u.code, width: 70 },
            { key: 'x', header: 'Xe', render: (u) => `${u.plate} · ${AMBULANCE_TYPE[u.type]}`, width: 190 },
            { key: 'k', header: 'Kíp', render: (u) => `${u.crewName} · ${u.members.map((m) => m.short).join(', ')}` },
            { key: 's', header: 'Trạng thái', render: (u) => <StatusChip label={UNIT_STATUS[u.status].label} tone={UNIT_STATUS[u.status].tone} />, width: 170 },
            { key: 'w', header: 'Ca tuần này', render: (u) => `${u.shiftsThisWeek} ca`, width: 100 },
            {
              key: 'a',
              header: '',
              width: 60,
              render: (u) => (
                <IconButton aria-label={`Gỡ ghép ${u.code}`} disabled={!!u.order || unpair.isPending} onClick={() => unpair.mutate(u.id)}>
                  <Icon name="link_off" />
                </IconButton>
              ),
            },
          ]}
        />
        <Notice sx={{ mt: 2 }}>Chỉ ghép được xe đang Sẵn sàng với kíp đủ 3 vai trò chưa thuộc đơn vị nào. Xe vào bảo dưỡng thì đơn vị tự gỡ ghép và không được xếp ca.</Notice>
      </Box>
      {pairing && (
        <Paper variant="elevation" elevation={2} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <Typography variant="h6" sx={{ flex: 1 }}>
              Ghép đơn vị mới
            </Typography>
            <IconButton aria-label="Đóng" onClick={() => setPairing(false)}>
              <Icon name="close" />
            </IconButton>
          </Stack>
          <TextField select label="Xe sẵn sàng chưa ghép" value={amb} onChange={(e) => setAmb(e.target.value)} size="medium" helperText={freeAmb.length ? undefined : 'Không có xe sẵn sàng nào chưa ghép'}>
            {freeAmb.map((a) => (
              <MenuItem key={a.id} value={a.id}>
                {a.plate} · {AMBULANCE_TYPE[a.type]}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label="Kíp đủ 3 vai trò chưa ghép" value={crew} onChange={(e) => setCrew(e.target.value)} size="medium" helperText={freeCrews.length ? undefined : 'Lập kíp đủ 3 vai trò ở trang Kíp xe'}>
            {freeCrews.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name} · {c.members.map((m) => m.short).join(', ')}
              </MenuItem>
            ))}
          </TextField>
          <Notice>Đơn vị mới chỉ nhận lệnh khi được xếp vào ca trực và cả kíp đã vào ca.</Notice>
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
            <Button variant="outlined" onClick={() => setPairing(false)}>
              Huỷ
            </Button>
            <Button variant="contained" disabled={!amb || !crew || pair.isPending} onClick={() => pair.mutate({ ambulanceId: amb, crewId: crew })}>
              Ghép đơn vị
            </Button>
          </Stack>
        </Paper>
      )}
    </Box>
  )
}
