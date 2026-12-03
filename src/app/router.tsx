import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { Box, CircularProgress } from '@mui/material'
import { HomeRedirect, RequireAuth, RequireRole } from '@/features/auth/guards'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { Shell } from './Shell'

// Routes follow the sitemap in the report. Each page is code-split per workspace; the
// route `handle.title` is shown in the top bar.

const fallback = (
  <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 200 }}>
    <CircularProgress />
  </Box>
)

function load<M>(importer: () => Promise<M>, name: keyof M) {
  const C = lazy(async () => ({ default: (await importer())[name] as ComponentType }))
  return (
    <Suspense fallback={fallback}>
      <C />
    </Suspense>
  )
}

const page = (path: string | undefined, title: string, element: ReactNode, extra: Partial<RouteObject> = {}): RouteObject =>
  ({ ...(path === undefined ? { index: true } : { path }), element, handle: { title }, ...extra }) as RouteObject


const dispatcher: RouteObject = {
  path: 'dispatch',
  element: <RequireRole roles={['DISPATCHER']} />,
  children: [
    page(undefined, 'Điều phối', load(() => import('@/features/dispatch/pages/ConsolePage'), 'ConsolePage')),
    page('incidents', 'Danh sách sự cố', load(() => import('@/features/dispatch/pages/CaseListPage'), 'CaseListPage')),
    page('incidents/new', 'Tiếp nhận cuộc gọi', load(() => import('@/features/dispatch/pages/CallIntakePage'), 'CallIntakePage')),
    page('incidents/:incidentId', 'Chi tiết sự cố', load(() => import('@/features/dispatch/pages/CaseDetailPage'), 'CaseDetailPage')),
    page('fleet', 'Đơn vị & trạm', load(() => import('@/features/dispatch/pages/FleetPage'), 'FleetPage')),
    page('hospitals', 'Bệnh viện', load(() => import('@/features/dispatch/pages/HospitalListPage'), 'HospitalListPage')),
    page('hospitals/:hospitalId', 'Chi tiết bệnh viện', load(() => import('@/features/dispatch/pages/HospitalDetailPage'), 'HospitalDetailPage')),
    page('schedule', 'Lịch trực', load(() => import('@/features/schedule/pages/DispatcherSchedulePage'), 'DispatcherSchedulePage')),
  ],
}

// Crew: home, incoming order, and schedule are shared; mission pages are per role.
const crew: RouteObject = {
  path: 'crew',
  element: <RequireRole roles={['DOCTOR', 'NURSE', 'DRIVER']} />,
  children: [
    page(undefined, 'Trang chủ', load(() => import('@/features/crew/pages/CrewHomePage'), 'CrewHomePage')),
    page('orders/:orderId', 'Lệnh điều động mới', load(() => import('@/features/crew/pages/IncomingOrderPage'), 'IncomingOrderPage')),
    page('schedule', 'Lịch trực', load(() => import('@/features/schedule/pages/CrewSchedulePage'), 'CrewSchedulePage')),
    {
      path: 'doctor',
      element: <RequireRole roles={['DOCTOR']} />,
      children: [
        page('mission', 'Nhiệm vụ', load(() => import('@/features/crew/pages/MissionPage'), 'MissionPage')),
        page('mission/patient', 'Hồ sơ bệnh nhân', load(() => import('@/features/crew/pages/PatientRecordPage'), 'PatientRecordPage')),
        page('mission/patients', 'Chọn bệnh nhân', load(() => import('@/features/crew/pages/PatientPickPage'), 'PatientPickPage')),
        page('mission/case', 'Chi tiết ca', load(() => import('@/features/crew/pages/CaseInfoPage'), 'CaseInfoPage')),
        page('mission/hospital', 'Bệnh viện tiếp nhận', load(() => import('@/features/crew/pages/ReceivingHospitalPage'), 'ReceivingHospitalPage')),
        page('mission/outcome', 'Kết quả nhiệm vụ', load(() => import('@/features/crew/pages/OutcomePage'), 'OutcomePage')),
      ],
    },
    {
      path: 'nurse',
      element: <RequireRole roles={['NURSE']} />,
      children: [
        page('mission', 'Nhiệm vụ', load(() => import('@/features/crew/pages/MissionPage'), 'MissionPage')),
        page('mission/patient', 'Hồ sơ bệnh nhân', load(() => import('@/features/crew/pages/PatientRecordPage'), 'PatientRecordPage')),
        page('mission/hospital', 'Thông báo tiếp nhận', load(() => import('@/features/crew/pages/ReceivingHospitalPage'), 'ReceivingHospitalPage')),
        page('mission/case', 'Chi tiết ca', load(() => import('@/features/crew/pages/CaseInfoPage'), 'CaseInfoPage')),
        page('mission/outcome', 'Ghi kết quả nhiệm vụ', load(() => import('@/features/crew/pages/OutcomePage'), 'OutcomePage')),
      ],
    },
    {
      path: 'driver',
      element: <RequireRole roles={['DRIVER']} />,
      children: [page('mission', 'Nhiệm vụ', load(() => import('@/features/crew/pages/MissionPage'), 'MissionPage')), page('mission/navigation', 'Dẫn đường', load(() => import('@/features/crew/pages/NavigationPage'), 'NavigationPage'))],
    },
  ],
}

const hospital: RouteObject = {
  path: 'hospital',
  element: <RequireRole roles={['HOSPITAL']} />,
  children: [
    { index: true, element: <Navigate to="notifications" replace /> },
    page('notifications', 'Thông báo tiếp nhận', load(() => import('@/features/hospital/pages/NoticesPage'), 'NoticesPage')),
    page('notifications/:noticeId', 'Thông báo tiếp nhận', load(() => import('@/features/hospital/pages/NoticesPage'), 'NoticesPage')),
    page('status', 'Tình trạng tiếp nhận', load(() => import('@/features/hospital/pages/StatusPage'), 'StatusPage')),
    page('facilities', 'Danh mục cơ sở', load(() => import('@/features/hospital/pages/FacilitiesPage'), 'FacilitiesPage')),
    page('history', 'Lịch sử tiếp nhận', load(() => import('@/features/hospital/pages/HistoryPage'), 'HistoryPage')),
    page('profile', 'Thông tin bệnh viện', load(() => import('@/features/hospital/pages/ProfilePage'), 'ProfilePage')),
  ],
}

const station: RouteObject = {
  path: 'station',
  element: <RequireRole roles={['STATION']} />,
  children: [
    { index: true, element: <Navigate to="operations" replace /> },
    page('operations', 'Điều hành trạm', load(() => import('@/features/station/pages/OperationsPage'), 'OperationsPage')),
    page('ambulances', 'Xe của trạm', load(() => import('@/features/station/pages/AmbulancesPage'), 'AmbulancesPage')),
    page('ambulances/:ambulanceId', 'Chi tiết xe', load(() => import('@/features/station/pages/AmbulanceDetailPage'), 'AmbulanceDetailPage')),
    page('personnel', 'Nhân sự trạm', load(() => import('@/features/station/pages/PersonnelPage'), 'PersonnelPage')),
    page('crews', 'Kíp xe', load(() => import('@/features/station/pages/CrewsPage'), 'CrewsPage')),
    page('crews/:crewId', 'Chi tiết kíp', load(() => import('@/features/station/pages/CrewDetailPage'), 'CrewDetailPage')),
    page('units', 'Đơn vị xe', load(() => import('@/features/station/pages/UnitsPage'), 'UnitsPage')),
    page('shifts', 'Ca trực', load(() => import('@/features/station/pages/ShiftsPage'), 'ShiftsPage')),
    page('profile', 'Thông tin trạm', load(() => import('@/features/station/pages/StationProfilePage'), 'StationProfilePage')),
  ],
}

const admin: RouteObject = {
  path: 'admin',
  element: <RequireRole roles={['ADMIN']} />,
  children: [
    { index: true, element: <Navigate to="users" replace /> },
    page('users', 'Tài khoản người dùng', load(() => import('@/features/admin/pages/UsersPage'), 'UsersPage')),
    page('users/:userId', 'Chi tiết người dùng', load(() => import('@/features/admin/pages/UserDetailPage'), 'UserDetailPage')),
    page('dispatch-center/staff', 'Nhân sự trung tâm điều phối', load(() => import('@/features/admin/pages/DispatchStaffPage'), 'DispatchStaffPage')),
    page('dispatch-center/shifts', 'Ca trực trung tâm', load(() => import('@/features/admin/pages/DispatchShiftsPage'), 'DispatchShiftsPage')),
    page('stations', 'Trạm vệ tinh', load(() => import('@/features/admin/pages/StationsPage'), 'StationsPage')),
    page('stations/:stationId', 'Chi tiết trạm', load(() => import('@/features/admin/pages/StationDetailPage'), 'StationDetailPage')),
    page('hospitals', 'Bệnh viện tiếp nhận', load(() => import('@/features/admin/pages/HospitalsPage'), 'HospitalsPage')),
    page('hospitals/:hospitalId', 'Chi tiết bệnh viện', load(() => import('@/features/admin/pages/AdminHospitalDetailPage'), 'AdminHospitalDetailPage')),
    page('audit-logs', 'Nhật ký hệ thống', load(() => import('@/features/admin/pages/AuditLogsPage'), 'AuditLogsPage')),
    page('health', 'Sức khoẻ hệ thống', load(() => import('@/features/admin/pages/HealthPage'), 'HealthPage')),
  ],
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Shell />,
        children: [
          { index: true, element: <HomeRedirect /> },
          page('account/password', 'Tài khoản', load(() => import('@/features/auth/pages/AccountPage'), 'AccountPage')),
          dispatcher,
          crew,
          hospital,
          station,
          admin,
        ],
      },
    ],
  },
  { path: '*', element: <HomeRedirect /> },
])

