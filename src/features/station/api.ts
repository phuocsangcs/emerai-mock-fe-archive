import { api, useAction, useApi } from '@/shared/api/hooks'
import type { Ambulance, ShiftSlot, Station } from '@/shared/api/types'
import type { AmbulanceView, CrewView, PersonnelView, ShiftWeek, StationOps, StationShiftItem, UnitView } from '@/shared/api/views'

export const useOps = () => useApi<StationOps>(['st-ops'], '/station/operations', { live: 2500 })
export const useAmbulances = () => useApi<AmbulanceView[]>(['st-amb'], '/station/ambulances', { live: 10_000 })
export const useAmbulance = (id?: string) => useApi<AmbulanceView>(['st-amb', id], id ? `/station/ambulances/${id}` : null, { live: 10_000 })
export const usePersonnel = () => useApi<PersonnelView[]>(['st-personnel'], '/station/personnel')
export const useCrews = () => useApi<CrewView[]>(['st-crews'], '/station/crews', { live: 10_000 })
export const useCrew = (id?: string) => useApi<CrewView>(['st-crews', id], id ? `/station/crews/${id}` : null, { live: 10_000 })
export const useCrewShifts = (id?: string) => useApi<{ date: string; slot: ShiftSlot; unit: string; state: string }[]>(['st-crew-shifts', id], id ? `/station/crews/${id}/shifts` : null)
export const useUnits = () => useApi<(UnitView & { shiftsThisWeek: number })[]>(['st-units'], '/station/units', { live: 5000 })
export const useShifts = (start: string | null) => useApi<ShiftWeek<StationShiftItem>>(['st-shifts', start], `/station/shifts${start ? `?start=${start}` : ''}`)
export const useStationProfile = () => useApi<Station>(['st-profile'], '/station/profile')

const all = undefined
export const useResolve = (onDone: () => void) => useAction((v: { id: string; unitId: string }) => api.post<{ orderId: string }>(`/station/replacements/${v.id}/resolve`, { unitId: v.unitId }), { invalidate: all, success: (r) => `Đã ra lệnh thay thế ${r.orderId} · ĐPV được cập nhật`, onSuccess: onDone })
export const useMarkReady = (onDone: () => void) => useAction((id: string) => api.post(`/station/units/${id}/ready`), { invalidate: all, success: 'Đơn vị đã sẵn sàng nhận lệnh', onSuccess: onDone })
export const useSaveAmbulance = (onDone?: () => void) =>
  useAction((v: Partial<Ambulance> & { id?: string; note?: string }) => (v.id ? api.patch<AmbulanceView>(`/station/ambulances/${v.id}`, v) : api.post<AmbulanceView>('/station/ambulances', v)), { invalidate: all, success: 'Đã lưu thông tin xe', onSuccess: onDone })
export const useUpdatePersonnel = (onDone: () => void) => useAction((v: { id: string } & Partial<PersonnelView>) => api.patch(`/station/personnel/${v.id}`, v), { invalidate: [['st-personnel']], success: 'Đã cập nhật hồ sơ chuyên môn', onSuccess: onDone })
export const useSaveCrew = () => useAction((v: { id: string; doctorId: string | null; nurseId: string | null; driverId: string | null }) => api.put<CrewView>(`/station/crews/${v.id}`, v), { invalidate: all })
export const useNewCrew = () => useAction(() => api.post<CrewView>('/station/crews'), { invalidate: [['st-crews']], success: (c) => `Đã tạo ${c.name}` })
export const usePairUnit = (onDone: () => void) => useAction((v: { ambulanceId: string; crewId: string }) => api.post('/station/units', v), { invalidate: all, success: 'Đã ghép đơn vị · cần xếp ca trực trước khi nhận lệnh', onSuccess: onDone })
export const useUnpairUnit = () => useAction((id: string) => api.delete(`/station/units/${id}`), { invalidate: all, success: 'Đã gỡ ghép đơn vị' })
export const useSaveShift = (onDone: () => void) => useAction((v: { date: string; slot: ShiftSlot; unitIds: string[] }) => api.put('/station/shifts', v), { invalidate: [['st-shifts']], success: 'Đã lưu ca trực', onSuccess: onDone })
export const useCopyWeek = () => useAction((start: string) => api.post('/station/shifts/copy-previous', { start }), { invalidate: [['st-shifts']], success: 'Đã sao chép lịch tuần trước' })
export const useSaveStation = () => useAction((v: Partial<Station>) => api.patch('/station/profile', v), { invalidate: all, success: 'Đã lưu thông tin trạm' })
