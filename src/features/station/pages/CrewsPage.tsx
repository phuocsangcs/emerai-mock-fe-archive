import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Box, Button, ButtonBase, CircularProgress, IconButton, Paper, Stack, Typography } from '@mui/material'
import type { CrewView, PersonnelView } from '@/shared/api/views'
import { Icon } from '@/shared/ui/Icon'
import { Notice } from '@/shared/ui/Notice'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SearchField } from '@/shared/ui/SearchField'
import { StatusChip } from '@/shared/ui/StatusChip'
import { UserAvatar } from '@/shared/ui/UserAvatar'
import { useToast } from '@/shared/ui/toast'
import { useCrews, useNewCrew, usePersonnel, useSaveCrew } from '../api'
import { ROLE_LABEL } from './PersonnelPage'

type Slot = 'doctorId' | 'nurseId' | 'driverId'
const SLOTS: [Slot, 'DOCTOR' | 'NURSE' | 'DRIVER'][] = [
  ['doctorId', 'DOCTOR'],
  ['nurseId', 'NURSE'],
  ['driverId', 'DRIVER'],
]
type Draft = Record<string, Record<Slot, string | null>>

/** ST-03: build crews of exactly one doctor, one nurse and one driver. */
export function CrewsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const crews = useCrews()
  const people = usePersonnel()
  const save = useSaveCrew()
  const newCrew = useNewCrew()
  const [draft, setDraft] = useState<Draft>({})
  const [active, setActive] = useState<string | null>(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    if (crews.data) setDraft(Object.fromEntries(crews.data.map((c) => [c.id, { doctorId: c.doctorId, nurseId: c.nurseId, driverId: c.driverId }])))
  }, [crews.data])
  const assigned = useMemo(() => new Set(Object.values(draft).flatMap((d) => Object.values(d).filter(Boolean) as string[])), [draft])
  if (!crews.data || !people.data) return <CircularProgress />
  const byId = new Map(people.data.map((p) => [p.id, p]))
  const changed = crews.data.filter((c) => draft[c.id] && SLOTS.some(([k]) => draft[c.id][k] !== c[k]))
  const free = people.data.filter((p) => !assigned.has(p.id) && (!q || p.name.toLowerCase().includes(q.toLowerCase())))
  const target = (p: PersonnelView) => {
    const slot = SLOTS.find(([, r]) => r === p.role)![0]
    return crews.data!.find((c) => c.id === active && !draft[c.id][slot]) ?? crews.data!.find((c) => !draft[c.id]?.[slot])
  }
  const put = (crewId: string, slot: Slot, id: string | null) => setDraft((d) => ({ ...d, [crewId]: { ...d[crewId], [slot]: id } }))
  const commit = async () => {
    for (const c of changed) await save.mutateAsync({ id: c.id, ...draft[c.id] })
    toast(`Đã lưu ${changed.length} kíp`)
  }
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 260px', gap: 2, alignItems: 'start' }}>
      <Box>
        <PageHeader
          title="Kíp xe"
          subtitle="Lập kíp từ nhân sự đủ điều kiện của trạm · mỗi kíp 1 bác sĩ, 1 điều dưỡng, 1 lái xe"
          actions={
            <>
              <Button variant="outlined" startIcon={<Icon name="add" size={18} />} disabled={newCrew.isPending} onClick={() => newCrew.mutate()}>
                Kíp mới
              </Button>
              <Button variant="contained" startIcon={<Icon name="check" size={18} />} disabled={!changed.length || save.isPending} onClick={commit}>
                Lưu kíp{changed.length ? ` (${changed.length})` : ''}
              </Button>
            </>
          }
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 1.5 }}>
          {crews.data.map((c: CrewView) => {
            const d = draft[c.id] ?? { doctorId: c.doctorId, nurseId: c.nurseId, driverId: c.driverId }
            const n = SLOTS.filter(([k]) => d[k]).length
            const missing = SLOTS.filter(([k]) => !d[k]).map(([, r]) => ROLE_LABEL[r].toLowerCase())
            return (
              <Paper key={c.id} onClick={() => setActive(c.id)} sx={{ p: 1.5, cursor: 'pointer', borderColor: active === c.id ? 'warning.main' : undefined, borderWidth: active === c.id ? 2 : 1 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Icon name="groups" size={20} color="#2A5EA8" />
                  <Typography variant="subtitle2" sx={{ flex: 1, fontWeight: 500 }}>
                    {c.name}
                  </Typography>
                  <StatusChip label={`${n}/3`} tone={n === 3 ? 'info' : 'neutral'} />
                  <IconButton size="small" aria-label={`Mở ${c.name}`} onClick={() => navigate(`/station/crews/${c.id}`)}>
                    <Icon name="open_in_new" size={16} />
                  </IconButton>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {c.plate ? `Ghép với xe ${c.plate} · ${c.unitCode}` : 'Chưa ghép xe'}
                </Typography>
                <Stack spacing={0.75} sx={{ mt: 1 }}>
                  {SLOTS.map(([k, role]) => {
                    const p = d[k] ? byId.get(d[k]!) : undefined
                    return p ? (
                      <Stack key={k} direction="row" spacing={1} sx={{ alignItems: 'center', p: 1, borderRadius: 1, bgcolor: 'surface.low' }}>
                        <UserAvatar name={p.name} size={28} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" noWrap>
                            {p.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {ROLE_LABEL[role]}
                          </Typography>
                        </Box>
                        <IconButton size="small" aria-label={`Bỏ ${p.name} khỏi ${c.name}`} disabled={!!c.unitCode && c.ambulanceState === null} onClick={(e) => (e.stopPropagation(), put(c.id, k, null))}>
                          <Icon name="close" size={18} />
                        </IconButton>
                      </Stack>
                    ) : (
                      <Stack key={k} direction="row" spacing={1} sx={{ alignItems: 'center', p: 1, borderRadius: 1, border: '1px dashed', borderColor: 'outline.variant' }}>
                        <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: 'surface.high', display: 'grid', placeItems: 'center' }}>
                          <Icon name="add" size={16} />
                        </Box>
                        <Box>
                          <Typography variant="body2">Chưa gán</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {ROLE_LABEL[role]}
                          </Typography>
                        </Box>
                      </Stack>
                    )
                  })}
                </Stack>
                <Stack direction="row" spacing={0.5} sx={{ mt: 1, alignItems: 'center', color: n === 3 ? 'success.main' : 'warning.main' }}>
                  <Icon name={n === 3 ? 'check_circle' : 'warning'} size={14} />
                  <Typography variant="caption">{n === 3 ? 'Đủ 3 vai trò · có thể ghép thành đơn vị' : `Thiếu ${missing.join(', ')} — chưa thể ghép đơn vị`}</Typography>
                </Stack>
              </Paper>
            )
          })}
        </Box>
        <Notice sx={{ mt: 2 }}>Quy tắc: mỗi kíp gồm đúng 1 bác sĩ, 1 điều dưỡng và 1 lái xe đủ điều kiện. Một người chỉ thuộc một kíp. Kíp đang làm nhiệm vụ không đổi được thành viên. Xe được ghép với kíp ở trang Đơn vị.</Notice>
      </Box>
      <Paper sx={{ p: 1.5, bgcolor: 'surface.low' }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 1 }}>
          Nhân sự đủ điều kiện chưa có kíp
        </Typography>
        <SearchField value={q} onChange={setQ} placeholder="Tìm nhân sự" width="100%" />
        <Stack spacing={1} sx={{ mt: 1.5 }}>
          {free.map((p) => {
            const t = target(p)
            const blocked = p.personnelStatus === 'LEAVE' || p.status !== 'ACTIVE' || p.personnelStatus === 'INCOMPLETE'
            return (
              <Paper key={p.id} sx={{ p: 1.25, display: 'flex', alignItems: 'center', gap: 1, opacity: blocked ? 0.6 : 1 }}>
                <UserAvatar name={p.name} size={30} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                      {p.name}
                    </Typography>
                    <StatusChip label={ROLE_LABEL[p.role]} tone={p.role === 'NURSE' ? 'tertiary' : 'info'} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {p.personnelStatus === 'LEAVE' ? `Nghỉ phép đến ${p.leaveUntil ? new Date(p.leaveUntil).toLocaleDateString('vi-VN').slice(0, 5) : '?'}` : p.personnelStatus === 'INCOMPLETE' ? 'Chờ bổ sung hồ sơ' : p.status !== 'ACTIVE' ? 'Tài khoản bị khoá' : t ? `Có thể gán vào ${t.name}` : 'Chưa thuộc kíp nào'}
                  </Typography>
                </Box>
                <ButtonBase disabled={blocked || !t} aria-label={`Gán ${p.name}`} onClick={() => t && put(t.id, SLOTS.find(([, r]) => r === p.role)![0], p.id)} sx={{ width: 32, height: 32, borderRadius: '50%', bgcolor: blocked || !t ? 'transparent' : 'container.primary', color: 'container.onPrimary' }}>
                  {!blocked && t && <Icon name="add" />}
                </ButtonBase>
              </Paper>
            )
          })}
          {!free.length && (
            <Typography variant="body2" color="text.secondary">
              Mọi nhân sự đã thuộc một kíp.
            </Typography>
          )}
        </Stack>
      </Paper>
    </Box>
  )
}
