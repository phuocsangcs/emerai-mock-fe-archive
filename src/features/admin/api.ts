import { api, useAction, useApi } from '@/shared/api/hooks'
import type { AuditRecord, Hospital, Role, ServiceHealth, ShiftSlot, Station } from '@/shared/api/types'
import type { AccountDetail, AccountView, CenterShiftItem, HospitalDetail, HospitalView, ShiftWeek, StationDetail, StationView } from '@/shared/api/views'

export type HealthData = { services: ServiceHealth[]; sources: { name: string; detail: string; status: 'UP' | 'DEGRADED' }[]; events: { at: string; text: string; level: 'WARN' | 'INFO' }[] }

export const useUsers = () => useApi<AccountView[]>(['a-users'], '/admin/users')
export const useUser = (id?: string) => useApi<AccountDetail>(['a-user', id], id ? `/admin/users/${id}` : null)
export const useCenterStaff = () => useApi<AccountView[]>(['a-staff'], '/admin/center-staff')
export const useCenterShifts = (start: string | null) => useApi<ShiftWeek<CenterShiftItem>>(['a-shifts', start], `/admin/center-shifts${start ? `?start=${start}` : ''}`)
export const useStations = () => useApi<StationView[]>(['a-stations'], '/admin/stations')
export const useStation = (id?: string) => useApi<StationDetail>(['a-station', id], id ? `/admin/stations/${id}` : null)
export const useAdminHospitals = () => useApi<(HospitalView & { accountCount: number })[]>(['a-hospitals'], '/admin/hospitals', { live: 15_000 })
export const useAdminHospital = (id?: string) => useApi<HospitalDetail>(['a-hospital', id], id ? `/admin/hospitals/${id}` : null)
export const useAudit = (category: string, q: string, result: string) =>
  useApi<{ total: number; rows: AuditRecord[] }>(['a-audit', category, q, result], `/admin/audit?category=${category}&q=${encodeURIComponent(q)}&result=${result}`, { live: 5000 })
export const useHealth = () => useApi<HealthData>(['a-health'], '/admin/health', { live: 10_000 })

const inv = [['a-users'], ['a-user'], ['a-staff'], ['a-station'], ['a-hospital'], ['notifications']]
export const useAccountAction = () =>
  useAction((v: { id: string; action: 'unlock' | 'lock' | 'disable' | 'enable' }) => api.post<AccountView>(`/admin/users/${v.id}/${v.action}`), {
    invalidate: inv,
    success: (a) => `${a.username}: ${a.status === 'ACTIVE' ? 'đã hoạt động' : a.status === 'LOCKED' ? 'đã khoá' : 'đã vô hiệu hoá'}`,
  })
export const useResetPassword = () => useAction((v: { id: string; verifiedBy: string }) => api.post<{ tempPassword: string; expiresInHours: number }>(`/admin/users/${v.id}/reset-password`, v), { invalidate: inv })
export const useUpdateUser = (onDone?: () => void) => useAction((v: { id: string; role?: Role; unitId?: string | null; position?: string }) => api.patch<AccountView>(`/admin/users/${v.id}`, v), { invalidate: inv, success: 'Đã cập nhật tài khoản', onSuccess: onDone })
export const useCreateUser = () => useAction((v: { username: string; name: string; role: Role; unitId?: string; phone?: string; position?: string }) => api.post<AccountView & { tempPassword: string }>('/admin/users', v), { invalidate: inv })
export const useSaveCenterShift = () => useAction((v: { date: string; slot: ShiftSlot; members: { userId: string; duty: CenterShiftItem['duty'] }[] }) => api.put('/admin/center-shifts', v), { invalidate: [['a-shifts']], success: 'Đã lưu ca' })
export const useCopyCenterWeek = () => useAction((start: string) => api.post('/admin/center-shifts/copy-previous', { start }), { invalidate: [['a-shifts']], success: 'Đã sao chép lịch tuần trước' })
export const useSaveStation = (onDone?: () => void) => useAction((v: Partial<Station> & { id?: string }) => (v.id ? api.patch(`/admin/stations/${v.id}`, v) : api.post('/admin/stations', v)), { invalidate: [['a-stations'], ['a-station']], success: 'Đã lưu trạm', onSuccess: onDone })
export const useSaveHospital = (onDone?: () => void) => useAction((v: Partial<Hospital> & { id?: string; issueToken?: boolean }) => (v.id ? api.patch(`/admin/hospitals/${v.id}`, v) : api.post('/admin/hospitals', v)), { invalidate: [['a-hospitals'], ['a-hospital']], success: 'Đã lưu bệnh viện', onSuccess: onDone })
