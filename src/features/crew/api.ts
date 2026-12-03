import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { api, useAction, useApi } from '@/shared/api/hooks'
import type { MissionOutcome, PatientCondition, Vitals } from '@/shared/api/types'
import type { CrewHome, HospitalOption, MissionView, PatientView } from '@/shared/api/views'

export const useCrewHome = () => useApi<CrewHome>(['crew-home'], '/crew/home', { live: 3000 })
export const useMission = () => useApi<MissionView | null>(['mission'], '/crew/mission', { live: 2000 })
export const useHospitalOptions = (enabled: boolean) => useApi<HospitalOption[]>(['hospital-options'], '/crew/hospital-options', { live: 15_000, enabled })

const inv = [['mission'], ['crew-home'], ['notifications']]

export const useAccept = () =>
  useAction((id: string) => api.post<{ started: boolean; pending: string[] }>(`/crew/orders/${id}/accept`), {
    invalidate: inv,
    success: (r) => (r.started ? 'Cả kíp đã xác nhận · bắt đầu nhiệm vụ' : `Đã xác nhận · chờ ${r.pending.join(', ')}`),
  })
export const useReturned = () => useAction(() => api.post('/crew/return'), { invalidate: inv, success: 'Đã báo xe về trạm' })
export const useArrive = () => useAction((id: string) => api.post(`/crew/orders/${id}/arrive`), { invalidate: inv, success: 'Đã ghi mốc đến nơi' })
export const useAssignPatient = () => useAction((v: { orderId: string; patientId?: string }) => api.post<PatientView>(`/crew/orders/${v.orderId}/patient`, { patientId: v.patientId }), { invalidate: inv, success: (p) => `Đã xác minh ${p.label} và gán cho xe` })
export const useUpdatePatient = () => useAction((v: { id: string; vitals?: Omit<Vitals, 'at'>; name?: string; age?: number; summary?: string; history?: string }) => api.patch<PatientView>(`/crew/patients/${v.id}`, v), { invalidate: inv, success: 'Đã lưu & đồng bộ' })
export const useAddCare = () => useAction((v: { id: string; text: string }) => api.post<PatientView>(`/crew/patients/${v.id}/care`, { text: v.text }), { invalidate: inv, success: 'Đã ghi nhật ký xử trí' })
export const useChooseHospital = (onDone?: () => void) => useAction((v: { orderId: string; hospitalId: string }) => api.post(`/crew/orders/${v.orderId}/destination`, { hospitalId: v.hospitalId }), { invalidate: [...inv, ['hospital-options']], success: 'Đã gửi thông báo tiếp nhận · tài xế nhận đích mới', onSuccess: onDone })
export const useSendMessage = () => useAction((v: { noticeId: string; text: string }) => api.post(`/crew/notices/${v.noticeId}/messages`, { text: v.text }), { invalidate: inv })
export const useOutcome = (onDone: () => void) =>
  useAction((v: { orderId: string; outcome: MissionOutcome; condition?: PatientCondition; summary?: string; receiver?: string; note?: string }) => api.post(`/crew/orders/${v.orderId}/outcome`, v), {
    invalidate: inv,
    success: 'Đã ghi kết quả · lệnh của xe hoàn tất',
    onSuccess: onDone,
  })
export const useForceMajeure = (onDone: () => void) => useAction((v: { orderId: string; reason: string; needsHelp: boolean }) => api.post(`/crew/orders/${v.orderId}/force-majeure`, v), { invalidate: inv, success: 'Đã gửi yêu cầu thay xe tới trạm · ĐPV được báo tự động', onSuccess: onDone })

/** A new order takes over the screen, wherever the crew member is in the app. */
export function useIncomingOrderRedirect(pendingOrderId: string | null | undefined) {
  const navigate = useNavigate()
  useEffect(() => {
    if (pendingOrderId) navigate(`/crew/orders/${pendingOrderId}`)
  }, [pendingOrderId, navigate])
}

export const STAGES = ['Nhận lệnh', 'Đang đến', 'Hiện trường', 'Chuyển viện', 'Bàn giao']
