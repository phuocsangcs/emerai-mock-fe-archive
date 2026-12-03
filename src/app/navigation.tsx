import type { Role } from '@/features/auth/roles'
import type { NavItem } from '@/shared/layouts/nav'

const account: NavItem = { label: 'Tài khoản', path: '/account/password', icon: 'person' }

// Doctor and nurse share the bottom bar layout but each has its own mission pages.
const crewMedical = (role: 'doctor' | 'nurse'): NavItem[] => [
  { label: 'Trang chủ', path: '/crew', icon: 'dashboard' },
  { label: 'Nhiệm vụ', path: `/crew/${role}/mission`, icon: 'assignment' },
  { label: 'Bệnh nhân', path: `/crew/${role}/mission/patient`, icon: 'medical_services' },
  { label: 'Bệnh viện', path: `/crew/${role}/mission/hospital`, icon: 'local_hospital' },
]

// Menu of each role, in the order of the Figma navigation rail / bottom bar.
export const navigation: Record<Role, NavItem[]> = {
  DISPATCHER: [
    { label: 'Điều phối', path: '/dispatch', icon: 'dashboard' },
    { label: 'Sự cố', path: '/dispatch/incidents', icon: 'assignment' },
    { label: 'Tiếp nhận', path: '/dispatch/incidents/new', icon: 'add_call' },
    { label: 'Đội xe', path: '/dispatch/fleet', icon: 'ambulance' },
    { label: 'Bệnh viện', path: '/dispatch/hospitals', icon: 'local_hospital' },
    { label: 'Lịch trực', path: '/dispatch/schedule', icon: 'calendar_month' },
    account,
  ],
  DOCTOR: crewMedical('doctor'),
  NURSE: crewMedical('nurse'),
  DRIVER: [
    { label: 'Trang chủ', path: '/crew', icon: 'dashboard' },
    { label: 'Nhiệm vụ', path: '/crew/driver/mission', icon: 'assignment' },
    { label: 'Dẫn đường', path: '/crew/driver/mission/navigation', icon: 'navigation' },
  ],
  HOSPITAL: [
    { label: 'Thông báo', path: '/hospital/notifications', icon: 'assignment' },
    { label: 'Tình trạng', path: '/hospital/status', icon: 'bed' },
    { label: 'Danh mục', path: '/hospital/facilities', icon: 'medical_services' },
    { label: 'Lịch sử', path: '/hospital/history', icon: 'history' },
    { label: 'Bệnh viện', path: '/hospital/profile', icon: 'local_hospital' },
    account,
  ],
  STATION: [
    { label: 'Điều hành', path: '/station/operations', icon: 'dashboard' },
    { label: 'Xe', path: '/station/ambulances', icon: 'ambulance' },
    { label: 'Nhân sự', path: '/station/personnel', icon: 'badge' },
    { label: 'Kíp xe', path: '/station/crews', icon: 'groups' },
    { label: 'Đơn vị', path: '/station/units', icon: 'link' },
    { label: 'Ca trực', path: '/station/shifts', icon: 'calendar_month' },
    { label: 'Trạm', path: '/station/profile', icon: 'home_work' },
    account,
  ],
  ADMIN: [
    { label: 'Tài khoản', path: '/admin/users', icon: 'manage_accounts' },
    { label: 'Nhân sự', path: '/admin/dispatch-center/staff', icon: 'badge' },
    { label: 'Ca trực', path: '/admin/dispatch-center/shifts', icon: 'calendar_month' },
    { label: 'Trạm', path: '/admin/stations', icon: 'home_work' },
    { label: 'Bệnh viện', path: '/admin/hospitals', icon: 'local_hospital' },
    { label: 'Nhật ký', path: '/admin/audit-logs', icon: 'history' },
    { label: 'Hệ thống', path: '/admin/health', icon: 'monitor_heart' },
    account,
  ],
}
