import { api, useAction, useApi } from '@/shared/api/hooks'
import type { Facility, Hospital, HospitalLoad } from '@/shared/api/types'
import type { HospitalStatusView, NoticeView } from '@/shared/api/views'

export const useNotices = () => useApi<NoticeView[]>(['h-notices'], '/hospital/notices', { live: 2500 })
export const useNotice = (id: string | undefined) => useApi<NoticeView>(['h-notice', id], id ? `/hospital/notices/${id}` : null, { live: 2500 })
export const useHistory = (q: string) => useApi<NoticeView[]>(['h-history', q], `/hospital/history?q=${encodeURIComponent(q)}`)
export const useStatus = () => useApi<HospitalStatusView>(['h-status'], '/hospital/status', { live: 15_000 })
export const useFacilities = () => useApi<Facility[]>(['h-facilities'], '/hospital/facilities')
export const useProfile = () => useApi<Hospital>(['h-profile'], '/hospital/profile')

export const useOpenNotice = () => useAction((id: string) => api.post(`/hospital/notices/${id}/open`), { invalidate: [['h-notices'], ['h-notice'], ['notifications']] })
export const useReply = () => useAction((v: { id: string; text: string }) => api.post(`/hospital/notices/${v.id}/messages`, { text: v.text }), { invalidate: [['h-notices'], ['h-notice']] })
export const useReport = () =>
  useAction((v: { load: HospitalLoad; available: Record<string, number>; note: string }) => api.post('/hospital/status', v), { invalidate: [['h-status']], success: 'Đã phát cập nhật · điều phối viên và kíp xe thấy ngay' })
export const useSaveFacility = (onDone: () => void) =>
  useAction((v: Partial<Facility> & { id?: string }) => (v.id ? api.patch<Facility>(`/hospital/facilities/${v.id}`, v) : api.post<Facility>('/hospital/facilities', v)), { invalidate: [['h-facilities'], ['h-status']], success: 'Đã lưu hạng mục', onSuccess: onDone })
export const useSaveContacts = () => useAction((contacts: Hospital['contacts']) => api.patch('/hospital/profile', { contacts }), { invalidate: [['h-profile']], success: 'Đã lưu liên hệ của khoa Cấp cứu' })
export const useSignHandover = () => useAction((id: string) => api.post(`/hospital/handovers/${id}/sign`), { invalidate: [['h-notices'], ['h-notice'], ['h-history']], success: 'Đã ký nhận bàn giao bệnh nhân' })
export const useDisputeHandover = (onDone: () => void) =>
  useAction((v: { id: string; note: string }) => api.post(`/hospital/handovers/${v.id}/dispute`, { note: v.note }), { invalidate: [['h-notices'], ['h-notice']], success: 'Đã ghi ý kiến không đồng ý · kíp xe và điều phối viên được báo', onSuccess: onDone })
