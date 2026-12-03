import { api, useAction, useApi } from '@/shared/api/hooks'
import type { CallView, CloseCheck, DashboardData, HospitalDetail, HospitalView, IncidentDetail, IncidentSummary, StationView, UnitOption, UnitView } from '@/shared/api/views'

export const useDashboard = () => useApi<DashboardData>(['dashboard'], '/dashboard', { live: true })
export const useIncidents = () => useApi<IncidentSummary[]>(['incidents'], '/incidents', { live: 5000 })
export const useIncident = (id: string | undefined) => useApi<IncidentDetail>(['incident', id], id ? `/incidents/${id}` : null, { live: true })
export const useUnitOptions = (id: string | null | undefined, enabled = true) =>
  useApi<UnitOption[]>(['unit-options', id], id ? `/incidents/${id}/unit-options` : null, { live: 4000, enabled })
export const useCloseCheck = (id: string, enabled: boolean) => useApi<CloseCheck>(['close-check', id], `/incidents/${id}/close-check`, { enabled })
export const useFleet = () => useApi<{ units: UnitView[]; stations: StationView[] }>(['fleet'], '/fleet', { live: true })
export const useHospitals = () => useApi<HospitalView[]>(['hospitals'], '/hospitals', { live: 10_000 })
export const useHospital = (id: string | undefined) => useApi<HospitalDetail>(['hospital', id], id ? `/hospitals/${id}` : null, { live: 10_000 })
export const useCall = (id: string | null) => useApi<CallView>(['call', id], id ? `/calls/${id}` : null, { live: 1000 })

export const useDispatch = (incidentId: string, onDone?: () => void) =>
  useAction((v: { unitIds: string[]; note: string }) => api.post<{ orderIds: string[] }>(`/incidents/${incidentId}/orders`, v), {
    success: (r) => `Đã gửi ${r.orderIds.length} lệnh điều động (${r.orderIds.join(', ')})`,
    onSuccess: onDone,
  })
export const useCancelIncident = (incidentId: string, onDone?: () => void) =>
  useAction((v: { reason: string; note: string }) => api.post(`/incidents/${incidentId}/cancel`, v), { success: `Đã huỷ sự cố #${incidentId}`, onSuccess: onDone })
export const useCloseIncident = (incidentId: string, onDone?: () => void) =>
  useAction((v: { note: string }) => api.post(`/incidents/${incidentId}/close`, v), { success: `Đã đóng sự cố #${incidentId}`, onSuccess: onDone })
