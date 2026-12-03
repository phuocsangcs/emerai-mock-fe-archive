import type { Role } from '@/shared/api/types'

export type { Role }

export const CREW_ROLES: Role[] = ['DOCTOR', 'NURSE', 'DRIVER']

export const roleLabel: Record<Role, string> = {
  DISPATCHER: 'Điều phối viên',
  DOCTOR: 'Bác sĩ',
  NURSE: 'Điều dưỡng',
  DRIVER: 'Lái xe',
  HOSPITAL: 'Nhân viên bệnh viện',
  STATION: 'Nhân viên trạm',
  ADMIN: 'Quản trị viên CNTT',
}

/** Role names as written in the requirements (shown in account tables). */
export const roleCode: Record<Role, string> = {
  DISPATCHER: 'Dispatcher',
  DOCTOR: 'Ambulance Doctor',
  NURSE: 'Ambulance Nurse',
  DRIVER: 'Driver',
  HOSPITAL: 'Hospital Personnel',
  STATION: 'Station Staff',
  ADMIN: 'IT Administrator',
}

export const homeOf: Record<Role, string> = {
  DISPATCHER: '/dispatch',
  DOCTOR: '/crew',
  NURSE: '/crew',
  DRIVER: '/crew',
  HOSPITAL: '/hospital/notifications',
  STATION: '/station/operations',
  ADMIN: '/admin/users',
}

/** Path segment of each crew role's mission pages. */
export const crewPath = { DOCTOR: 'doctor', NURSE: 'nurse', DRIVER: 'driver' } as const
