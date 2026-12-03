// Seed data for the mock backend. Everything is invented demo data: hospital names are
// fictional, people and phone numbers are made up. Times are relative to the moment the
// mock database is created, so the demo always looks "live".

import type { Handover,
  Account,
  Ambulance,
  AuditRecord,
  CenterShift,
  ClockIn,
  Crew,
  DispatchOrder,
  Facility,
  Hospital,
  Incident,
  LatLng,
  LoginSession,
  Patient,
  ReceivingNotice,
  ReceptionReport,
  ReplacementRequest,
  ShiftSlot,
  Station,
  StationShift,
  Unit,
  Vitals,
} from '../types'
import { makeRoute } from './geo'
import { currentSlot, shiftDate, vnDate as localDate } from '../../lib/time'

export type Db = {
  version: number
  createdAt: string
  seq: Record<string, number>
  accounts: (Account & { password: string })[]
  sessions: LoginSession[]
  stations: Station[]
  ambulances: Ambulance[]
  crews: Crew[]
  units: Unit[]
  stationShifts: StationShift[]
  centerShifts: CenterShift[]
  clockIns: ClockIn[]
  incidents: Incident[]
  patients: Patient[]
  orders: DispatchOrder[]
  replacements: ReplacementRequest[]
  hospitals: Hospital[]
  facilities: Facility[]
  reports: ReceptionReport[]
  notices: ReceivingNotice[]
  handovers: Handover[]
  audit: AuditRecord[]
  calls: CallSession[]
}

export type CallSession = { id: string; startedAt: string; endedAt: string | null; desk: string; by: string; incidentId: string | null }

export const DB_VERSION = 8
export const DEMO_PASSWORD = 'Emerai@2026'

const MIN = 60_000

export function seed(): Db {
  const now = Date.now()
  const ago = (min: number) => new Date(now - min * MIN).toISOString()
  const ahead = (days: number) => new Date(now + days * 86_400_000).toISOString()
  const day = (offset: number) => localDate(new Date(now + offset * 86_400_000))
  const slot = currentSlot(new Date(now))
  const slotDate = shiftDate(new Date(now))

  // ---------- Stations ----------
  const st = (id: string, code: string, name: string, address: string, location: LatLng, coverage: string, phone: string): Station => ({
    id,
    code,
    name,
    address,
    location,
    phone,
    coverage,
    coverageRadiusKm: 4,
    openedAt: '2024-01-15',
    status: 'ACTIVE',
    leadDoctor: '',
    updatedAt: ago(60 * 24 * 6),
    updatedBy: 'Đặng Hải Nam',
    contacts: [
      { label: 'Điện thoại trực', value: phone },
      { label: 'Trưởng trạm', value: '' },
    ],
  })
  const stations: Station[] = [
    st('st-q10', 'ST-Q10', 'Trạm Q.10', '285 Cách Mạng Tháng 8, P.12, Q.10', { lat: 10.7752, lng: 106.6668 }, 'Q.10, Q.11, một phần Q.3 và Q.5', '028 3865 1150'),
    st('st-q5', 'ST-Q5', 'Trạm Q.5', '201 Nguyễn Chí Thanh, Q.5', { lat: 10.7585, lng: 106.6627 }, 'Q.5, Q.6, Q.8', '028 3855 2210'),
    st('st-bt', 'ST-BT', 'Trạm Bình Thạnh', '12 Nơ Trang Long, Bình Thạnh', { lat: 10.8035, lng: 106.6988 }, 'Bình Thạnh, Phú Nhuận', '028 3841 0115'),
    st('st-q7', 'ST-Q7', 'Trạm Q.7', '9 Nguyễn Lương Bằng, Q.7', { lat: 10.7300, lng: 106.7210 }, 'Q.7, Nhà Bè, Q.4', '028 3776 0115'),
    st('st-q3', 'ST-Q3', 'Trạm Q.3', '30 Lê Văn Sỹ, Q.3', { lat: 10.7865, lng: 106.6815 }, 'Q.3, Q.1, Phú Nhuận', '028 3930 0115'),
    st('st-gv', 'ST-GV', 'Trạm Gò Vấp', '150 Quang Trung, Gò Vấp', { lat: 10.8335, lng: 106.6640 }, 'Gò Vấp, Q.12', '028 3894 0115'),
  ]

  // ---------- People ----------
  type Seed = Partial<Account> & Pick<Account, 'id' | 'username' | 'name' | 'role'>
  const titleOf = (role: Account['role']) => (role === 'DOCTOR' ? 'BS. ' : role === 'NURSE' ? 'ĐD. ' : role === 'DRIVER' ? 'LX. ' : '')
  const acc = (s: Seed): Account & { password: string } => ({
    displayName: titleOf(s.role) + s.name,
    unitType: s.role === 'HOSPITAL' ? 'HOSPITAL' : ['DISPATCHER', 'ADMIN'].includes(s.role) ? 'CENTER' : 'STATION',
    unitId: null,
    email: `${s.username.split('.').pop()}@emerai.vn`,
    phone: '09' + String(10_000_000 + ((s.id.length * 7919 + s.name.length * 104729) % 89_999_999)).padStart(8, '0'),
    status: 'ACTIVE',
    failedAttempts: 0,
    lastLoginAt: ago(30 + (s.name.length % 7) * 40),
    createdAt: '2026-08-12T02:00:00Z',
    createdBy: 'Đặng Hải Nam',
    position: '',
    certificate: null,
    licenseNo: null,
    personnelStatus: 'OFF_SHIFT',
    leaveUntil: null,
    mustChangePassword: false,
    password: DEMO_PASSWORD,
    ...s,
  })
  const cert115 = (months: number) => ({ name: 'ĐP cấp cứu 115', expiresAt: ahead(months * 30) })
  const accounts: (Account & { password: string })[] = [
    acc({ id: 'u-ha', username: 'dieuphoi.ha', name: 'Nguyễn Thu Hà', role: 'DISPATCHER', position: 'Trưởng ca', certificate: cert115(16), personnelStatus: 'ON_SHIFT', lastLoginAt: ago(6) }),
    acc({ id: 'u-mai', username: 'dieuphoi.mai', name: 'Lê Mai', role: 'DISPATCHER', position: 'Điều phối viên', certificate: { name: 'ĐP cấp cứu 115', expiresAt: ahead(10) }, personnelStatus: 'ON_SHIFT' }),
    acc({ id: 'u-hminh', username: 'dieuphoi.hminh', name: 'Hoàng Minh', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(7), personnelStatus: 'ON_SHIFT' }),
    acc({ id: 'u-khoa', username: 'dieuphoi.khoa', name: 'Trần Khoa', role: 'DISPATCHER', position: 'Trưởng ca', certificate: cert115(9) }),
    acc({ id: 'u-yen', username: 'dieuphoi.yen', name: 'Phan Yến', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(2) }),
    acc({ id: 'u-linh', username: 'dieuphoi.linh', name: 'Đỗ Linh', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(6), personnelStatus: 'LEAVE', leaveUntil: ahead(4) }),
    acc({ id: 'u-bao', username: 'dieuphoi.bao', name: 'Ngô Bảo', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(23) }),
    acc({ id: 'u-ngan', username: 'dieuphoi.ngan', name: 'Phí Ngân', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(11), personnelStatus: 'ON_SHIFT' }),
    acc({ id: 'u-huy', username: 'dieuphoi.huy', name: 'Tống Huy', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(14) }),
    acc({ id: 'u-loc', username: 'dieuphoi.loc', name: 'Vương Đình Lộc', role: 'DISPATCHER', position: 'Trưởng ca', certificate: cert115(20) }),
    acc({ id: 'u-my', username: 'dieuphoi.my', name: 'Kha Mỹ', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(8) }),
    acc({ id: 'u-van', username: 'dieuphoi.van', name: 'Lạc Vân', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(5) }),
    acc({ id: 'u-tu', username: 'dieuphoi.tu', name: 'Nghiêm Tú', role: 'DISPATCHER', position: 'Điều phối viên', certificate: cert115(17) }),
    acc({ id: 'u-quoc', username: 'dieuphoi.quoc', name: 'Lê Quốc', role: 'DISPATCHER', position: 'Điều phối viên', status: 'DISABLED', lastLoginAt: '2026-10-02T03:00:00Z' }),
    acc({ id: 'u-nam', username: 'admin.nam', name: 'Đặng Hải Nam', role: 'ADMIN', position: 'Quản trị viên CNTT', lastLoginAt: ago(15) }),
    acc({ id: 'u-ngocanh', username: 'bv.ngocanh', name: 'Phạm Ngọc Anh', role: 'HOSPITAL', unitId: 'h-saomai', position: 'Điều phối khoa Cấp cứu', lastLoginAt: ago(25) }),
    acc({ id: 'u-lequang', username: 'bv.lequang', name: 'Lê Quang', role: 'HOSPITAL', unitId: 'h-saomai', position: 'Điều dưỡng trưởng khoa Cấp cứu' }),
    acc({ id: 'u-phuc', username: 'bv.phuc', name: 'Lê Văn Phúc', role: 'HOSPITAL', unitId: 'h-binhminh', position: 'Trưởng khoa Cấp cứu' }),
    acc({ id: 'u-vy', username: 'bv.tranvy', name: 'Trần Vy', role: 'HOSPITAL', unitId: 'h-binhminh', position: 'Điều phối khoa Cấp cứu' }),
    acc({ id: 'u-pnam', username: 'bv.pnam', name: 'Mạc Thu', role: 'HOSPITAL', unitId: 'h-phuongnam', position: 'Điều phối khoa Cấp cứu' }),
    acc({ id: 'u-tson', username: 'bv.tanson', name: 'Kiều Oanh', role: 'HOSPITAL', unitId: 'h-tanson', position: 'Điều phối khoa Cấp cứu' }),
    acc({ id: 'u-hduong', username: 'bv.huongduong', name: 'Tạ Hùng', role: 'HOSPITAL', unitId: 'h-huongduong', position: 'Điều phối khoa Cấp cứu' }),
    acc({ id: 'u-hsen', username: 'bv.hoasen', name: 'Lý Nhàn', role: 'HOSPITAL', unitId: 'h-hoasen', position: 'Điều phối khoa Cấp cứu' }),
  ]
  const staff: [string, string, string, string][] = [
    ['u-tung', 'tram10.tung', 'Võ Thanh Tùng', 'st-q10'],
    ['u-trang', 'tram5.trang', 'Lâm Thu Trang', 'st-q5'],
    ['u-tquang', 'trambt.quang', 'Trịnh Quang', 'st-bt'],
    ['u-hai', 'tram7.hai', 'Ngô Hải', 'st-q7'],
    ['u-dlan', 'tram3.lan', 'Đinh Lan', 'st-q3'],
  ]
  for (const [id, username, name, unitId] of staff)
    accounts.push(acc({ id, username, name, role: 'STATION', unitId, position: 'Nhân viên trạm', personnelStatus: 'ON_SHIFT' }))

  // Crews. Station Q.10 is the detailed demo station; the others get generated people.
  const crewPeople: Record<string, [string, string, string][]> = {
    'st-q10': [
      ['Trần Minh', 'Lê Hoa', 'Phạm Tài'],
      ['Nguyễn Lâm', 'Trần Như', 'Hồ Quang'],
      ['Đỗ Hà', 'Kim Thoa', 'Vũ Phát'],
      ['Lý Khang', 'Mai Thu', 'Tô Bảo'],
    ],
    'st-q5': [
      ['Phạm Vy', 'Ngô Phúc', 'Lâm Long'],
      ['Đặng Hải', 'Hồ Mai', 'Lê Đức'],
    ],
    'st-bt': [
      ['Võ Khánh', 'Trịnh Ngọc', 'Bùi Sơn'],
      ['Cao Tâm', 'Lưu Yến', 'Hà Hưng'],
    ],
    'st-q7': [
      ['Huỳnh Vân', 'Đinh Linh', 'Phan Hùng'],
      ['Tạ Lâm', 'Châu Như', 'Mạc Phát'],
    ],
    'st-q3': [['Lương Thảo', 'Âu Hằng', 'Quách Quang']],
    'st-gv': [
      ['Trương Kim', 'La Trinh', 'Thái Bảo'],
      ['Ông Toàn', 'Lạc Kim', 'Văn Toàn'],
    ],
  }
  const usernames = new Set(accounts.map((a) => a.username))
  const slug = (prefix: string, name: string) => {
    const base = prefix + '.' + name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, '').toLowerCase()
    let u = base
    for (let i = 2; usernames.has(u); i++) u = base + i
    usernames.add(u)
    return u
  }
  const crews: Crew[] = []
  const crewLetters = 'ABCDEFGHIKLMNPQ'
  let letter = 0
  for (const [stationId, list] of Object.entries(crewPeople)) {
    list.forEach(([doc, nurse, driver]) => {
      const L = crewLetters[letter++]
      const ids = (['DOCTOR', 'NURSE', 'DRIVER'] as const).map((role, i) => {
        const name = [doc, nurse, driver][i]
        const id = stationId === 'st-q10' && L === 'A' ? ['u-tminh', 'u-hoa', 'u-tai'][i] : `u-${L.toLowerCase()}${i}`
        const username = id === 'u-tminh' ? 'bs.tranminh' : id === 'u-hoa' ? 'dd.lehoa' : id === 'u-tai' ? 'lx.phamtai' : slug(['bs', 'dd', 'lx'][i], name)
        usernames.add(username)
        accounts.push(
          acc({
            id,
            username,
            name,
            role,
            unitId: stationId,
            position: ['Bác sĩ', 'Điều dưỡng', 'Lái xe'][i],
            certificate:
              role === 'DRIVER'
                ? { name: 'Bằng lái hạng D', expiresAt: ahead(365 * 3) }
                : { name: role === 'DOCTOR' ? 'ACLS' : 'BLS', expiresAt: ahead(id === 'u-hoa' ? 12 : 200 + letter * 30) },
            licenseNo: role === 'DRIVER' ? 'Hạng D' : `CCHN 0${12345 + letter * 1111 + i}/HCM`,
            personnelStatus: 'ON_SHIFT',
          }),
        )
        return id
      })
      crews.push({ id: `crew-${L.toLowerCase()}`, name: `Kíp ${L}`, stationId, doctorId: ids[0], nurseId: ids[1], driverId: ids[2], createdBy: 'Võ Thanh Tùng' })
    })
  }
  // Q.10 extras: people not yet in a crew, one locked account, one incomplete profile.
  accounts.push(
    acc({ id: 'u-thoa2', username: 'dd.kimthoa', name: 'Kim Thoa', role: 'NURSE', unitId: 'st-q10', position: 'Điều dưỡng', certificate: { name: 'BLS', expiresAt: ahead(300) }, personnelStatus: 'OFF_SHIFT' }),
    acc({ id: 'u-hquang2', username: 'lx.hoquang', name: 'Hồ Văn Quang', role: 'DRIVER', unitId: 'st-q10', position: 'Lái xe', personnelStatus: 'INCOMPLETE' }),
    acc({ id: 'u-phat2', username: 'lx.vuphat', name: 'Vũ Văn Phát', role: 'DRIVER', unitId: 'st-q10', position: 'Lái xe', certificate: { name: 'Bằng lái hạng D', expiresAt: ahead(900) }, personnelStatus: 'LEAVE', leaveUntil: ahead(3), status: 'LOCKED', failedAttempts: 5, lastLoginAt: ago(150) }),
  )

  // ---------- Ambulances and units ----------
  const EQUIP_ALS = ['Máy sốc điện', 'Máy thở', 'Monitor', 'Bình oxy', 'Cáng']
  const EQUIP_BLS = ['Bình oxy', 'Cáng', 'Nẹp cố định']
  const plates = ['51B-024.17', '51B-035.06', '51B-018.22', '51B-040.33', '51B-030.62', '51B-028.11', '51B-031.88', '51B-044.21', '51B-022.90', '51B-033.27', '51B-027.05', '51B-019.40', '51B-020.14']
  const ambulances: Ambulance[] = []
  const units: Unit[] = []
  crews.forEach((c, i) => {
    const s = stations.find((x) => x.id === c.stationId)!
    const type = i % 3 === 2 ? 'BLS' : 'ALS'
    const amb: Ambulance = {
      id: `amb-${i + 1}`,
      plate: plates[i],
      type,
      stationId: c.stationId,
      model: i % 2 ? 'Hyundai Solati 2023' : 'Ford Transit 2022',
      equipment: type === 'ALS' ? EQUIP_ALS : EQUIP_BLS,
      readiness: 'READY',
      lastServiceAt: '2026-10-02',
      nextServiceAt: '2027-01-02',
      updatedAt: ago(40),
      history: [
        { at: ago(60 * 8), status: 'Bắt đầu ca', note: 'Kiểm tra đầu ca đạt' },
        { at: ago(60 * 24 * 7), status: 'Bảo dưỡng', note: 'Thay lốp sau, 3 giờ' },
      ],
    }
    ambulances.push(amb)
    units.push({
      id: `U-${c.name.slice(-1)}`,
      code: `U-${c.name.slice(-1)}`,
      stationId: c.stationId,
      ambulanceId: amb.id,
      crewId: c.id,
      status: 'AVAILABLE',
      position: { lat: s.location.lat + (i % 2 ? 0.0012 : -0.001), lng: s.location.lng + (i % 2 ? -0.001 : 0.0012) },
      positionAt: ago(0.05),
      positionLabel: `Tại ${s.name}`,
      currentOrderId: null,
      returnRoute: null,
    })
  })
  ambulances.push({
    id: 'amb-maint',
    plate: '51B-020.14',
    type: 'BLS',
    stationId: 'st-q10',
    model: 'Toyota Hiace 2019',
    equipment: EQUIP_BLS,
    readiness: 'MAINTENANCE',
    lastServiceAt: '2026-11-16',
    nextServiceAt: '2026-11-30',
    updatedAt: ago(60 * 26),
    history: [{ at: ago(60 * 26), status: 'Bảo dưỡng', note: 'Bảo dưỡng định kỳ, dự kiến 3 ngày' }],
  })
  const unit = (code: string) => units.find((u) => u.code === code)!

  // ---------- Shifts ----------
  // Each unit works one 8-hour shift a day, rotating daily, so no unit works two shifts in a
  // row. The dispatch centre has three teams of one lead and three dispatchers, rotating daily.
  // At seed time the demo dispatcher's team is on the current shift.
  const stationShifts: StationShift[] = []
  const centerShifts: CenterShift[] = []
  const centerTeams = [
    ['u-ha', 'u-mai', 'u-hminh', 'u-ngan'],
    ['u-khoa', 'u-yen', 'u-bao', 'u-huy'],
    ['u-loc', 'u-my', 'u-van', 'u-tu'],
  ]
  const mod3 = (n: number) => ((n % 3) + 3) % 3
  const dSlot = slotDate === day(0) ? 0 : -1
  for (let d = -10; d <= 14; d++) {
    const date = day(d)
    for (const s of [1, 2, 3] as ShiftSlot[]) {
      for (const station of stations) {
        const own = units.filter((u) => u.stationId === station.id)
        const ids = own.filter((_, i) => mod3(i + d - dSlot + slot - 1) === s - 1).map((u) => u.id)
        stationShifts.push({ id: `ss-${station.id}-${date}-${s}`, stationId: station.id, date, slot: s, unitIds: ids })
      }
      const team = centerTeams[mod3(s - slot + (d - dSlot))]
      centerShifts.push({ id: `cs-${date}-${s}`, date, slot: s, desk: 'Bàn ĐP 3', members: team.map((userId, i) => ({ userId, duty: i === 0 ? 'LEAD' : i === 3 ? 'SUB' : 'MAIN' })) })
    }
  }
  const clockIns: ClockIn[] = []
  const rosteredNow = stationShifts.filter((x) => x.date === slotDate && x.slot === slot).flatMap((x) => x.unitIds)
  for (const c of crews.filter((c) => rosteredNow.includes(units.find((u) => u.crewId === c.id)!.id) || c.id === 'crew-a')) for (const uid of [c.doctorId, c.nurseId, c.driverId]) if (uid) clockIns.push({ userId: uid, date: slotDate, slot, inAt: ago(25 + (uid.length % 5)), outAt: null, mode: 'ROSTERED' })
  for (const uid of centerTeams[0]) clockIns.push({ userId: uid, date: slotDate, slot, inAt: ago(28), outAt: null, mode: 'ROSTERED' })

  // ---------- Hospitals ----------
  const hosp = (h: Omit<Hospital, 'code' | 'contacts' | 'updatedAt' | 'updatedBy' | 'apiTokenDays' | 'updateChannel' | 'activation'> & Partial<Hospital>): Hospital => ({
    code: 'BV-' + h.id.slice(2, 6).toUpperCase(),
    updateChannel: 'WEB',
    apiTokenDays: null,
    activation: 'ACTIVE',
    contacts: [
      { label: 'Đường dây cấp cứu', value: h.hotline },
      { label: 'Trực khoa Cấp cứu', value: '0909 115 ' + String(100 + h.name.length) },
      { label: 'Trưởng khoa', value: h.contactName },
    ],
    updatedAt: ago(60 * 24 * 11),
    updatedBy: 'Đặng Hải Nam',
    ...h,
  })
  const hospitals: Hospital[] = [
    hosp({ id: 'h-binhminh', name: 'BV Đa khoa Bình Minh', address: '1 Nơ Trang Long, Bình Thạnh', district: 'Bình Thạnh', location: { lat: 10.8039, lng: 106.7025 }, rank: 'Hạng I', gate: 'cổng Cấp cứu đường Nơ Trang Long', hotline: '028 3841 2692', contactName: 'BS. Lê Văn Phúc', specialties: ['Chấn thương', 'Ngoại TK', 'Tim mạch'], capabilities: ['Chấn thương', 'Ngoại thần kinh', 'Tim mạch', 'Hồi sức tích cực', 'CT 24/7', 'Can thiệp mạch (DSA)'] }),
    hosp({ id: 'h-phuongnam', name: 'BV Trung ương Phương Nam', address: '201B Nguyễn Chí Thanh, Q.5', district: 'Quận 5', location: { lat: 10.7578, lng: 106.6590 }, rank: 'Hạng đặc biệt', gate: 'cổng Cấp cứu Nguyễn Chí Thanh', hotline: '028 3855 4137', contactName: 'BS. Võ Thành', specialties: ['Chấn thương', 'Ngoại TK', 'ICU'], capabilities: ['Chấn thương', 'Ngoại thần kinh', 'Tim mạch can thiệp', 'Hồi sức tích cực'], updateChannel: 'API', apiTokenDays: 41 }),
    hosp({ id: 'h-tanson', name: 'BV Đa khoa Tân Sơn', address: '1 Lý Thường Kiệt, Tân Bình', district: 'Tân Bình', location: { lat: 10.7920, lng: 106.6530 }, rank: 'Hạng I', gate: 'cổng Cấp cứu', hotline: '028 3869 0277', contactName: 'BS. Hà Minh', specialties: ['Chấn thương', 'Tim mạch'], capabilities: ['Chấn thương', 'Tim mạch', 'CT 24/7'] }),
    hosp({ id: 'h-saomai', name: 'BV Đa khoa Sao Mai', address: '88 Thành Thái, P.12, Q.10', district: 'Quận 10', location: { lat: 10.7745, lng: 106.6630 }, rank: 'Hạng I', gate: 'cổng Cấp cứu đường Thành Thái', hotline: '028 3865 4249', contactName: 'BS. Nguyễn Hữu', specialties: ['Tim mạch', 'Đột quỵ', 'ICU'], capabilities: ['Tim mạch can thiệp', 'Đột quỵ', 'Hồi sức tích cực', 'Cấp cứu', 'CT 24/7'], updatedBy: 'Phạm Ngọc Anh', updatedAt: ago(60 * 24 * 11) }),
    hosp({ id: 'h-huongduong', name: 'BV Đa khoa Hướng Dương', address: '468 Nguyễn Trãi, Q.5', district: 'Quận 5', location: { lat: 10.7550, lng: 106.6720 }, rank: 'Hạng I', gate: 'cổng Cấp cứu', hotline: '028 3923 4332', contactName: 'BS. Tống Lan', specialties: ['Ngoại TK', 'Sản'], capabilities: ['Ngoại thần kinh', 'Sản', 'Cấp cứu'] }),
    hosp({ id: 'h-hoasen', name: 'BV Nhi đồng Hoa Sen', address: '341 Sư Vạn Hạnh, Q.10', district: 'Quận 10', location: { lat: 10.7690, lng: 106.6700 }, rank: 'Hạng I', gate: 'cổng Cấp cứu Nhi', hotline: '028 3927 1119', contactName: 'BS. Kha Thy', specialties: ['Nhi', 'Sơ sinh'], capabilities: ['Nhi', 'Sơ sinh', 'Hồi sức nhi'] }),
    hosp({ id: 'h-anhduong', name: 'BV Đa khoa Ánh Dương', address: '05 Đường số 17A, Bình Tân', district: 'Bình Tân', location: { lat: 10.7650, lng: 106.6150 }, rank: 'Hạng II', gate: 'cổng Cấp cứu', hotline: '028 6265 0115', contactName: 'BS. Quan Dũng', specialties: ['Đột quỵ', 'Tim mạch'], capabilities: ['Đột quỵ', 'Tim mạch'], activation: 'PENDING' }),
  ]
  const FAC: [string, string, Facility['group'], boolean, string[]][] = [
    ['hscc', 'Giường hồi sức cấp cứu (HSCC)', 'BED', true, ['Cấp cứu', 'Hồi sức tích cực']],
    ['cath', 'Phòng can thiệp tim mạch (Cath-lab)', 'ROOM', true, ['Tim mạch can thiệp']],
    ['or', 'Phòng mổ cấp cứu', 'ROOM', true, ['Chấn thương', 'Ngoại thần kinh']],
    ['vent', 'Máy thở', 'EQUIPMENT', true, ['Hồi sức tích cực']],
    ['ct', 'CT scanner', 'EQUIPMENT', true, ['Đột quỵ', 'Chấn thương']],
    ['mri', 'MRI', 'EQUIPMENT', false, ['Đột quỵ']],
    ['crrt', 'Máy lọc máu liên tục', 'EQUIPMENT', false, ['Hồi sức tích cực']],
  ]
  const totals: Record<string, Record<string, number>> = {
    'h-binhminh': { hscc: 20, cath: 1, or: 3, vent: 18, ct: 1 },
    'h-phuongnam': { hscc: 40, cath: 3, or: 6, vent: 30, ct: 2, mri: 1 },
    'h-tanson': { hscc: 24, cath: 1, or: 4, vent: 14, ct: 1 },
    'h-saomai': { hscc: 10, cath: 2, or: 3, vent: 12, ct: 1, mri: 1, crrt: 2 },
    'h-huongduong': { hscc: 18, or: 3, vent: 8, ct: 1 },
    'h-hoasen': { hscc: 16, vent: 10, ct: 1 },
    'h-anhduong': { hscc: 12, cath: 1, vent: 6, ct: 1 },
  }
  const facilities: Facility[] = []
  for (const h of hospitals)
    for (const [key, name, group, rec, specialties] of FAC) {
      const total = totals[h.id][key]
      if (!total) continue
      facilities.push({
        id: `${h.id}:${key}`,
        hospitalId: h.id,
        name,
        short: { hscc: 'HSCC', cath: 'Cath-lab', or: 'Mổ', vent: 'Máy thở', ct: 'CT', mri: 'MRI', crrt: 'Lọc máu' }[key]!,
        group,
        total,
        forRecommendation: rec,
        state: key === 'mri' ? 'PAUSED' : key === 'crrt' ? 'RETIRED' : 'IN_USE',
        specialties,
        updatedAt: ago(60 * 24 * (key.length * 9)),
        updatedBy: key.length % 2 ? 'Lê Quang' : 'Phạm Ngọc Anh',
      })
    }
  const rep = (hospitalId: string, minAgo: number, load: ReceptionReport['load'], available: Record<string, number>, by: string, change: string): ReceptionReport => ({
    id: `rr-${hospitalId}-${minAgo}`,
    hospitalId,
    at: ago(minAgo),
    by,
    load,
    available: Object.fromEntries(Object.entries(available).map(([k, v]) => [`${hospitalId}:${k}`, v])),
    note: '',
    change,
  })
  const reports: ReceptionReport[] = [
    rep('h-binhminh', 3, 'NORMAL', { hscc: 6, cath: 0, or: 1, vent: 5, ct: 1 }, 'Khoa Cấp cứu', 'Hạn chế → Bình thường'),
    rep('h-binhminh', 140, 'BUSY', { hscc: 3, cath: 0, or: 1, vent: 4, ct: 1 }, 'Khoa Cấp cứu', 'Quá tải → Hạn chế'),
    rep('h-binhminh', 290, 'OVERLOADED', { hscc: 0, cath: 0, or: 0, vent: 2, ct: 1 }, 'Khoa Cấp cứu', 'Bình thường → Quá tải'),
    rep('h-binhminh', 440, 'NORMAL', { hscc: 8, cath: 1, or: 2, vent: 8, ct: 1 }, 'Trực đêm', 'Báo đầu ngày'),
    rep('h-phuongnam', 5, 'OVERLOADED', { hscc: 0, cath: 1, or: 1, vent: 3, ct: 1 }, 'Hệ thống bệnh viện (API)', 'HSCC 2/40 → 0/40'),
    rep('h-phuongnam', 95, 'BUSY', { hscc: 2, cath: 1, or: 2, vent: 5, ct: 2 }, 'Hệ thống bệnh viện (API)', 'Bình thường → Đông'),
    rep('h-tanson', 4, 'BUSY', { hscc: 4, cath: 1, or: 2, vent: 6, ct: 1 }, 'Khoa Cấp cứu', 'Bình thường → Đông'),
    rep('h-saomai', 14, 'BUSY', { hscc: 3, cath: 1, or: 0, vent: 4, ct: 1, mri: 0 }, 'Phạm Ngọc Anh', 'Bình thường → Đông'),
    rep('h-saomai', 130, 'NORMAL', { hscc: 3, cath: 1, or: 1, vent: 4, ct: 1, mri: 0 }, 'Lê Quang', 'Phòng mổ 1/3 → 0/3'),
    rep('h-saomai', 280, 'NORMAL', { hscc: 5, cath: 2, or: 1, vent: 6, ct: 1, mri: 0 }, 'Lê Quang', 'HSCC 5/10 → 3/10'),
    rep('h-huongduong', 22, 'NORMAL', { hscc: 5, or: 1, vent: 3, ct: 1 }, 'Khoa Cấp cứu', 'Báo định kỳ'),
    rep('h-hoasen', 6, 'NORMAL', { hscc: 8, vent: 6, ct: 1 }, 'Khoa Cấp cứu', 'Báo định kỳ'),
  ]

  // ---------- Incidents ----------
  const inc = (i: Partial<Incident> & Pick<Incident, 'id' | 'priority' | 'title' | 'address' | 'location'>, createdMin: number): Incident => ({
    reason: i.title,
    complaintCode: null,
    breathing: null,
    conscious: null,
    severeBleeding: null,
    criteria: [],
    priorityOverrideReason: null,
    callActive: false,
    adviceGiven: null,
    symptoms: '',
    hazards: 'Không có nguy hiểm',
    callerName: 'Người gọi',
    callerPhone: '0903456218',
    callerRelation: 'Người nhà',
    estimatedPatients: 1,
    status: 'OPEN',
    createdAt: ago(createdMin),
    createdBy: 'Nguyễn Thu Hà',
    calls: [{ id: `call-${i.id}-1`, at: ago(createdMin + 0.5), by: 'Nguyễn Thu Hà' }],
    aiTriage: null,
    dispatcherNote: '',
    cancelReason: null,
    cancelNote: null,
    closedAt: null,
    closeNote: null,
    ...i,
  })
  const incidents: Incident[] = [
    inc({ id: 'C-1042', priority: 'P1', complaintCode: 'ARR', breathing: 'NOT_BREATHING', conscious: 'NO', severeBleeding: 'NO', criteria: ['ARR-01'], title: 'Ngừng tim, nam ~60 tuổi', reason: 'Bố ngã quỵ, không thở', symptoms: 'Bất tỉnh, ngừng thở, tím tái', address: '125 Lý Thường Kiệt, P.7, Q.10', location: { lat: 10.7629, lng: 106.6602 }, callerName: 'Trần Quốc Huy', callerRelation: 'Con trai', callerPhone: '0903456218', aiTriage: { category: 'Ngừng tuần hoàn', specialty: 'Tim mạch', priority: 'P1', confidence: 0.86, decision: 'ACCEPTED' }, dispatcherNote: 'Người nhà đang ép tim theo hướng dẫn, cửa chính hướng chợ.' }, 2.2),
    inc({ id: 'C-1041', priority: 'P1', complaintCode: 'TRA', breathing: 'NORMAL', conscious: 'UNKNOWN', severeBleeding: 'NO', criteria: ['TRA-01', 'MCI-02'], title: 'Tai nạn giao thông, nhiều nạn nhân', reason: 'Va chạm xe máy – ô tô', symptoms: 'Bệnh nhân 1: chấn thương đầu, lơ mơ · Bệnh nhân 2: gãy chân', hazards: 'Xăng tràn, giao thông đông', address: 'Ngã tư Hàng Xanh, Bình Thạnh', location: { lat: 10.8016, lng: 106.7114 }, callerName: 'Nguyễn Văn Tú', callerRelation: 'Người đi đường', callerPhone: '0938112450', estimatedPatients: 3, dispatcherNote: 'Có CSGT tại hiện trường', calls: [{ id: 'call-1041-1', at: ago(16), by: 'Nguyễn Thu Hà' }, { id: 'call-1041-2', at: ago(14), by: 'Nguyễn Thu Hà' }], aiTriage: { category: 'Đa chấn thương', specialty: 'Chấn thương', priority: 'P1', confidence: 0.81, decision: 'ACCEPTED' } }, 16),
    inc({ id: 'C-1040', priority: 'P2', complaintCode: 'BRE', breathing: 'NORMAL', conscious: 'YES', criteria: ['BRE-02'], title: 'Khó thở, tiền sử COPD', reason: 'Khó thở tăng dần', symptoms: 'Khó thở tăng dần, nói được câu ngắn, có COPD', address: '45 Nguyễn Trãi, P.3, Q.5', location: { lat: 10.7546, lng: 106.6800 }, callerName: 'Lê Thị Hồng', callerRelation: 'Con gái', callerPhone: '0912334871' }, 23),
    inc({ id: 'C-1039', priority: 'P2', complaintCode: 'BRE', breathing: 'NORMAL', conscious: 'YES', criteria: ['BRE-02'], title: 'Đợt cấp COPD, SpO₂ 86%', reason: 'Khó thở, nữ 72 tuổi', symptoms: 'SpO₂ 86%, ho đờm', address: '12 Cách Mạng Tháng 8, Q.3', location: { lat: 10.7795, lng: 106.6855 }, callerName: 'Phạm Minh', callerRelation: 'Con trai', callerPhone: '0987220193' }, 38),
    inc({ id: 'C-1038', priority: 'P3', complaintCode: 'FAL', breathing: 'NORMAL', conscious: 'YES', criteria: ['GEN-08'], title: 'Té ngã tại nhà, đau hông', reason: 'Té ngã trong nhà tắm', symptoms: 'Đau hông phải, không tự đứng dậy', address: '88 Phan Xích Long, Phú Nhuận', location: { lat: 10.8005, lng: 106.6855 }, callerName: 'Vũ Thị Lan', callerRelation: 'Vợ', callerPhone: '0909887123' }, 4),
    inc({ id: 'C-1037', priority: 'P3', complaintCode: 'FEV', breathing: 'NORMAL', conscious: 'YES', title: 'Sốt cao kéo dài', address: '30 Lê Văn Sỹ, Q.3', location: { lat: 10.7880, lng: 106.6790 }, status: 'CLOSED', closedAt: ago(95), closeNote: 'Đã bàn giao' }, 170),
    inc({ id: 'C-1036', priority: 'P3', complaintCode: 'ABD', breathing: 'NORMAL', conscious: 'YES', criteria: ['ABD-02'], title: 'Đau bụng dữ dội', address: '150 Quang Trung, Gò Vấp', location: { lat: 10.8320, lng: 106.6660 }, status: 'CLOSED', closedAt: ago(150) }, 230),
    inc({ id: 'C-1035', priority: 'P4', complaintCode: 'SIC', title: 'Cuộc gọi không khẩn cấp', address: '—', location: { lat: 10.7700, lng: 106.6900 }, status: 'CANCELLED', cancelReason: 'Cuộc gọi giả / quấy rối', closedAt: ago(250) }, 255),
    inc({ id: 'C-1034', priority: 'P2', complaintCode: 'ABD', breathing: 'NORMAL', conscious: 'YES', criteria: ['ABD-01'], title: 'Đau bụng dữ dội, choáng váng', reason: 'Đau bụng dưới, choáng', symptoms: 'Đau bụng dưới dữ dội, choáng váng, da xanh', address: '210 Nguyễn Tri Phương, Q.10', location: { lat: 10.7600, lng: 106.6680 }, callerName: 'Đỗ Minh Khang', callerRelation: 'Chồng', callerPhone: '0977315520' }, 48),
    inc({ id: 'C-1031', priority: 'P1', complaintCode: 'CHE', breathing: 'NORMAL', conscious: 'YES', criteria: ['CHE-01'], title: 'Nhồi máu cơ tim cấp', address: '18 Ba Tháng Hai, Q.10', location: { lat: 10.7700, lng: 106.6750 }, status: 'CLOSED', closedAt: ago(170) }, 200),
    inc({ id: 'C-1027', priority: 'P2', complaintCode: 'FAL', breathing: 'NORMAL', conscious: 'YES', criteria: ['INJ-01'], title: 'Té cao, nghi gãy xương đùi', address: '72 Tô Hiến Thành, Q.10', location: { lat: 10.7770, lng: 106.6650 }, status: 'CLOSED', closedAt: ago(230) }, 260),
    inc({ id: 'C-1024', priority: 'P1', complaintCode: 'STR', breathing: 'NORMAL', conscious: 'YES', criteria: ['STR-01'], title: 'Đột quỵ, giờ thứ 2', address: '210 Hòa Hảo, Q.10', location: { lat: 10.7600, lng: 106.6630 }, status: 'CLOSED', closedAt: ago(270) }, 300),
    inc({ id: 'C-1019', priority: 'P3', complaintCode: 'CHE', breathing: 'NORMAL', conscious: 'YES', criteria: ['CHE-03'], title: 'Đau ngực không điển hình', address: '9 Hùng Vương, Q.5', location: { lat: 10.7570, lng: 106.6700 }, status: 'CLOSED', closedAt: ago(350) }, 380),
  ]

  // ---------- Orders and patients ----------
  const orders: DispatchOrder[] = []
  const patients: Patient[] = []
  const notices: ReceivingNotice[] = []
  const order = (o: Partial<DispatchOrder> & Pick<DispatchOrder, 'id' | 'incidentId' | 'unitId' | 'status'>, createdMin: number): DispatchOrder => {
    const d: DispatchOrder = {
      note: '',
      createdAt: ago(createdMin),
      createdBy: 'Nguyễn Thu Hà',
      acceptedAt: ago(createdMin - 0.5),
      acceptedBy: [],
      arrivedAt: null,
      departedAt: null,
      atHospitalAt: null,
      completedAt: null,
      route: null,
      supersedesId: null,
      supersededById: null,
      reason: null,
      outcome: null,
      outcomeBy: null,
      ...o,
    }
    orders.push(d)
    return d
  }
  const pat = (p: Partial<Patient> & Pick<Patient, 'id' | 'incidentId' | 'label' | 'summary' | 'priority'>): Patient => {
    const x: Patient = { name: null, age: null, sex: null, history: '', verified: false, unitId: null, hospitalId: null, vitals: null, vitalsLog: [], care: [], outcome: null, ...p }
    // Synthetic history: the first reading at the scene, 8 minutes before the latest one.
    if (x.vitals && !p.vitalsLog) {
      const first: Vitals = { ...x.vitals, at: new Date(Date.parse(x.vitals.at) - 8 * MIN).toISOString(), pulse: x.vitals.pulse + 6, spo2: Math.max(80, x.vitals.spo2 - 2), rr: x.vitals.rr + 2 }
      x.vitalsLog = [x.vitals, first]
    }
    patients.push(x)
    return x
  }
  const incidentOf = (id: string) => incidents.find((i) => i.id === id)!
  const hospitalOf = (id: string) => hospitals.find((h) => h.id === id)!
  const startedAgo = (min: number) => new Date(now - min * MIN)

  // C-1042: awaiting dispatch, one preliminary patient from the caller.
  pat({ id: 'p-1042-1', incidentId: 'C-1042', label: 'Bệnh nhân 1', summary: 'Nam ~60 tuổi · bất tỉnh, ngừng thở', priority: 'P1', age: 60, sex: 'M', history: 'Tăng huyết áp · nhồi máu cơ tim 2025 (đặt stent)' })

  // C-1041: three orders, one superseded after a breakdown.
  // Units by station: Q.10 A–D, Q.5 E–F, Bình Thạnh G–H, Q.7 I–K, Q.3 L, Gò Vấp M–N.
  const uG = unit('U-G'), uH = unit('U-H'), uL = unit('U-L')
  order({ id: 'DO-2201', incidentId: 'C-1041', unitId: uG.id, status: 'SUPERSEDED', supersededById: 'DO-2203', reason: 'Bất khả kháng: xe hỏng hệ thống phanh' }, 15)
  const d2202 = order({ id: 'DO-2202', incidentId: 'C-1041', unitId: uH.id, status: 'TRANSPORTING', arrivedAt: ago(8), departedAt: ago(1.5), note: '3 nạn nhân ước tính, 1 nặng · có CSGT tại chỗ' }, 14.5)
  d2202.route = { ...makeRoute(incidentOf('C-1041').location, hospitalOf('h-binhminh').location, 'HOSPITAL', startedAgo(0.3)), etaMinutes: 6 }
  const d2203 = order({ id: 'DO-2203', incidentId: 'C-1041', unitId: uL.id, status: 'EN_ROUTE', supersedesId: 'DO-2201', reason: 'Thay DO-2201 (bất khả kháng)' }, 9)
  d2203.route = makeRoute(stations.find((s) => s.id === 'st-q3')!.location, incidentOf('C-1041').location, 'SCENE', startedAgo(0.2))
  uG.status = 'FORCE_MAJEURE'
  uG.positionLabel = 'Đ. Điện Biên Phủ gần cầu Sài Gòn'
  uG.position = { lat: 10.799, lng: 106.708 }
  uG.positionAt = ago(0.8)
  uH.status = 'TRANSPORTING'
  uH.currentOrderId = 'DO-2202'
  uL.status = 'DISPATCHED'
  uL.currentOrderId = 'DO-2203'
  pat({ id: 'p-1041-1', incidentId: 'C-1041', label: 'Bệnh nhân 1', summary: 'Nam ~30 tuổi · chấn thương đầu, lơ mơ', priority: 'P1', age: 30, sex: 'M', verified: true, unitId: uH.id, hospitalId: 'h-binhminh', vitals: { at: ago(5), bp: '100/60', pulse: 112, spo2: 94, rr: 22, avpu: 'VOICE', temp: 36.6 }, care: [{ id: 'ce1', at: ago(6), text: 'Cố định cột sống cổ, băng ép vết thương đầu', by: 'BS. Cao Tâm' }] })
  pat({ id: 'p-1041-2', incidentId: 'C-1041', label: 'Bệnh nhân 2', summary: 'Nữ ~25 tuổi · gãy chân', priority: 'P3', age: 25, sex: 'F', verified: false })
  pat({ id: 'p-1041-3', incidentId: 'C-1041', label: 'Bệnh nhân 3', summary: 'Sơ bộ từ cuộc gọi 2', priority: 'P3' })
  notices.push({
    id: 'RN-501',
    incidentId: 'C-1041',
    patientId: 'p-1041-1',
    hospitalId: 'h-binhminh',
    orderId: 'DO-2202',
    sentAt: ago(1.6),
    sentBy: 'BS. Cao Tâm',
    openedAt: ago(1.2),
    status: 'OPENED',
    withdrawnAt: null,
    withdrawReason: null,
    handedOverAt: null,
    etaAt: new Date(now + 5 * MIN).toISOString(),
    summary: 'Nam ~30 tuổi, tai nạn giao thông, chấn thương đầu, chỉ đáp ứng khi gọi to.',
    history: 'Chưa rõ',
    prepare: ['Phòng mổ cấp cứu', 'CT scanner'],
    messages: [],
  })

  // C-1040: on scene.
  const uI = unit('U-E')
  const d2205 = order({ id: 'DO-2205', incidentId: 'C-1040', unitId: uI.id, status: 'ON_SCENE', arrivedAt: ago(9) }, 21)
  d2205.route = makeRoute(stations.find((s) => s.id === 'st-q5')!.location, incidentOf('C-1040').location, 'SCENE', startedAgo(20))
  uI.status = 'ON_SCENE'
  uI.currentOrderId = 'DO-2205'
  uI.position = incidentOf('C-1040').location
  pat({ id: 'p-1040-1', incidentId: 'C-1040', label: 'Bệnh nhân 1', name: 'Lê Văn Sáu', summary: 'Nam 68 tuổi · khó thở, COPD', priority: 'P2', age: 68, sex: 'M', verified: true, unitId: uI.id, vitals: { at: ago(4), bp: '150/90', pulse: 104, spo2: 89, rr: 28, avpu: 'ALERT', temp: 37.2 } })

  // C-1039: transporting to the demo hospital, notice not opened yet.
  const uK = unit('U-F')
  const d2206 = order({ id: 'DO-2206', incidentId: 'C-1039', unitId: uK.id, status: 'TRANSPORTING', arrivedAt: ago(24), departedAt: ago(2) }, 36)
  d2206.route = { ...makeRoute(incidentOf('C-1039').location, hospitalOf('h-saomai').location, 'HOSPITAL', startedAgo(0.25)), etaMinutes: 8 }
  uK.status = 'TRANSPORTING'
  uK.currentOrderId = 'DO-2206'
  pat({ id: 'p-1039-1', incidentId: 'C-1039', label: 'Bệnh nhân 1', name: 'Phạm Thị Lựu', summary: 'Nữ 72 tuổi · đợt cấp COPD, SpO₂ 86%', priority: 'P2', age: 72, sex: 'F', verified: true, unitId: uK.id, hospitalId: 'h-saomai', history: 'COPD 10 năm, tăng huyết áp', vitals: { at: ago(3), bp: '160/95', pulse: 118, spo2: 86, rr: 30, avpu: 'ALERT', temp: 37.8 }, care: [{ id: 'ce2', at: ago(10), text: 'Thở oxy qua mask 6 l/ph, khí dung Salbutamol', by: 'BS. Đặng Hải' }] })
  notices.push({
    id: 'RN-502',
    incidentId: 'C-1039',
    patientId: 'p-1039-1',
    hospitalId: 'h-saomai',
    orderId: 'DO-2206',
    sentAt: ago(2),
    sentBy: 'BS. Đặng Hải',
    openedAt: null,
    status: 'SENT',
    withdrawnAt: null,
    withdrawReason: null,
    handedOverAt: null,
    etaAt: new Date(now + 8 * MIN).toISOString(),
    summary: 'Nữ 72 tuổi, đợt cấp COPD, SpO₂ 86% khi thở khí trời, đã thở oxy 6 l/ph.',
    history: 'COPD 10 năm, tăng huyết áp',
    prepare: ['Máy thở', 'Giường hồi sức cấp cứu (HSCC)'],
    messages: [],
  })

  // Closed incidents with history for the hospital (H-04).
  const hist = (id: string, incidentId: string, unitCode: string, sentMin: number, status: ReceivingNotice['status'], summary: string, reason: string | null) => {
    const u = unit(unitCode)
    const oid = `DO-${2100 + Number(incidentId.slice(2)) - 1000}`
    order({ id: oid, incidentId, unitId: u.id, status: 'COMPLETED', completedAt: ago(sentMin - 25), outcome: status === 'WITHDRAWN' ? 'HANDED_OVER' : 'HANDED_OVER', outcomeBy: 'BS' }, sentMin + 20)
    const pid = `p-${incidentId.slice(2)}-1`
    pat({ id: pid, incidentId, label: 'Bệnh nhân 1', summary, priority: incidentOf(incidentId).priority, verified: true, unitId: u.id, hospitalId: status === 'WITHDRAWN' ? 'h-phuongnam' : 'h-saomai', outcome: 'HANDED_OVER' })
    notices.push({ id, incidentId, patientId: pid, hospitalId: 'h-saomai', orderId: oid, sentAt: ago(sentMin), sentBy: 'BS', openedAt: ago(sentMin - 1), status, withdrawnAt: status === 'WITHDRAWN' ? ago(sentMin - 6) : null, withdrawReason: reason, handedOverAt: status === 'HANDED_OVER' ? ago(sentMin - 21) : null, etaAt: ago(sentMin - 20), summary, history: '', prepare: [], messages: [] })
  }
  hist('RN-490', 'C-1031', 'U-B', 185, 'HANDED_OVER', 'Nam 45 tuổi · nhồi máu cơ tim cấp', null)
  hist('RN-486', 'C-1027', 'U-C', 245, 'WITHDRAWN', 'Té cao, nghi gãy xương đùi', 'BS đổi BV (hết phòng mổ)')
  hist('RN-483', 'C-1024', 'U-D', 285, 'WITHDRAWN', 'Đột quỵ, giờ thứ 2', 'BS đổi sang BV Trung ương Phương Nam')
  hist('RN-478', 'C-1019', 'U-A', 365, 'HANDED_OVER', 'Đau ngực không điển hình', null)
  // C-1034: the crew has handed over at Sao Mai and signed; the hospital still has to sign for it.
  hist('RN-499', 'C-1034', 'U-C', 30, 'HANDED_OVER', 'Nữ 29 tuổi · đau bụng dưới dữ dội, choáng váng, nghi chửa ngoài tử cung vỡ', null)
  const p1034 = patients.find((p) => p.id === 'p-1034-1')!
  Object.assign(p1034, { name: 'Đỗ Thị Hạnh', age: 29, sex: 'F', priority: 'P2', history: 'Chậm kinh 6 tuần, chưa khám thai', vitals: { at: ago(14), bp: '90/55', pulse: 122, spo2: 96, rr: 24, avpu: 'ALERT', temp: 36.9, by: 'ĐD. Kim Thoa' } })
  p1034.vitalsLog = [p1034.vitals!, { at: ago(24), bp: '95/60', pulse: 116, spo2: 97, rr: 22, avpu: 'ALERT', temp: 36.8, by: 'BS. Đỗ Hà' }]
  p1034.care = [
    { id: 'ce3', at: ago(26), text: 'Đánh giá ban đầu: đau bụng hạ vị phải, phản ứng thành bụng, da niêm nhợt. Nghi chửa ngoài tử cung vỡ.', by: 'BS. Đỗ Hà' },
    { id: 'ce4', at: ago(22), text: 'Đặt 2 đường truyền tĩnh mạch lớn, truyền Natri clorid 0,9% 500 ml nhanh', by: 'ĐD. Kim Thoa' },
    { id: 'ce5', at: ago(18), text: 'Thở oxy qua gọng mũi 3 l/phút, nằm đầu thấp', by: 'ĐD. Kim Thoa' },
  ]
  const rn499 = notices.find((n) => n.id === 'RN-499')!
  Object.assign(rn499, { sentBy: 'BS. Đỗ Hà', history: 'Chậm kinh 6 tuần, chưa khám thai', prepare: ['Phòng mổ cấp cứu', 'Máu nhóm O dự trữ'] })
  const handovers: Handover[] = [
    {
      id: 'HO-31',
      noticeId: 'RN-499',
      incidentId: 'C-1034',
      patientId: 'p-1034-1',
      status: 'PENDING',
      handoverAt: ago(9),
      condition: 'UNCHANGED',
      summary: 'Nữ 29 tuổi, đau bụng hạ vị dữ dội kèm choáng, nghi chửa ngoài tử cung vỡ. Mạch nhanh 122 lần/phút, huyết áp 90/55 mmHg, còn tỉnh. Đã truyền 500 ml Natri clorid 0,9%, thở oxy 3 l/phút. Cần mổ cấp cứu.',
      note: 'Người nhà (chồng) đi cùng xe, đã mang theo sổ khám thai cũ.',
      doctorName: 'BS. Đỗ Hà',
      doctorSignedAt: ago(9),
      receiverName: null,
      receivedBy: null,
      receivedAt: null,
      disputeNote: null,
    },
    {
      id: 'HO-22',
      noticeId: 'RN-490',
      incidentId: 'C-1031',
      patientId: 'p-1031-1',
      status: 'COMPLETED',
      handoverAt: ago(164),
      condition: 'STABLE',
      summary: 'Nam 45 tuổi, nhồi máu cơ tim cấp. Đã dùng Aspirin 300 mg nhai, thở oxy. Huyết động ổn định khi bàn giao.',
      note: null,
      doctorName: 'BS. Trần Minh',
      doctorSignedAt: ago(164),
      receiverName: 'BS. Lê Quang',
      receivedBy: 'Lê Quang',
      receivedAt: ago(162),
      disputeNote: null,
    },
  ]

  const replacements: ReplacementRequest[] = [
    { id: 'RR-11', orderId: 'DO-2201', unitId: uG.id, reason: 'Xe hỏng hệ thống phanh, không thể tiếp tục', locationLabel: 'Đ. Điện Biên Phủ gần cầu Sài Gòn (GPS)', needsHelp: false, at: ago(10), by: 'BS. Võ Khánh', status: 'RESOLVED', replacementOrderId: 'DO-2203' },
  ]

  // ---------- Audit and sessions ----------
  const audit: AuditRecord[] = [
    ['AUTH', 'Đăng nhập', 'Chrome · Windows', 'Nguyễn Thu Hà', 'u-ha', 'SUCCESS', 6],
    ['CASE', 'Tạo sự cố', '#C-1042 · P1 · ngừng tim', 'Nguyễn Thu Hà', 'u-ha', 'SUCCESS', 2.2],
    ['CASE', 'Chấp nhận phân loại AI', '#C-1042 · Ngừng tuần hoàn · P1', 'Nguyễn Thu Hà', 'u-ha', 'SUCCESS', 2.1],
    ['DISPATCH', 'Điều xe', '#C-1041 → 51B-031.88 (DO-2201)', 'Nguyễn Thu Hà', 'u-ha', 'SUCCESS', 15],
    ['DISPATCH', 'Báo bất khả kháng', 'DO-2201 · xe hỏng hệ thống phanh', 'BS. Võ Khánh', null, 'WARN', 10],
    ['DISPATCH', 'Ra lệnh thay thế', 'DO-2203 thay DO-2201', 'Trịnh Quang', 'u-tquang', 'SUCCESS', 9],
    ['HOSPITAL', 'Cập nhật tình trạng tiếp nhận', 'BV Đa khoa Sao Mai · Bình thường → Đông', 'Phạm Ngọc Anh', 'u-ngocanh', 'SUCCESS', 14],
    ['PATIENT', 'Sửa hồ sơ bệnh nhân', '#C-1033 · sinh hiệu (theo y lệnh)', 'ĐD. Lê Hoa', 'u-hoa', 'SUCCESS', 240],
    ['AUTH', 'Khoá tài khoản', 'lx.vuphat · 5 lần sai mật khẩu liên tiếp', 'lx.vuphat', 'u-phat2', 'WARN', 150],
    ['AUTH', 'Đăng nhập', 'lx.vuphat · sai mật khẩu (lần 5/5)', 'lx.vuphat', 'u-phat2', 'FAIL', 150.3],
    ['ACCOUNT', 'Đổi quyền', 'tram10.tung → Station Staff (Trạm Q.10)', 'Đặng Hải Nam', 'u-nam', 'SUCCESS', 420],
    ['RESOURCE', 'Cập nhật xe', '51B-020.14 → Bảo dưỡng', 'Võ Thanh Tùng', 'u-tung', 'SUCCESS', 60 * 26],
  ].map(([category, action, target, actor, actorId, result, min], i) => ({
    id: `au-${1000 + i}`,
    at: ago(min as number),
    category: category as AuditRecord['category'],
    action: action as string,
    target: target as string,
    actor: actor as string,
    actorId: actorId as string | null,
    result: result as AuditRecord['result'],
    ip: String(actorId).startsWith('u-h') ? '192.168.10.23' : '10.0.4.' + (17 + i),
  }))
  const sessions: LoginSession[] = [
    { id: 'ses-1', userId: 'u-ha', device: 'EmerAI PWA · Android', ip: '10.0.4.17', startedAt: ago(120), active: true },
    { id: 'ses-2', userId: 'u-ha', device: 'Chrome · Windows', ip: '10.0.4.18', startedAt: ago(60 * 17), active: false },
  ]

  return {
    version: DB_VERSION,
    createdAt: new Date(now).toISOString(),
    seq: { session: 10, incident: 1043, order: 2212, notice: 503, handover: 40, audit: 2000, patient: 1, replacement: 12, call: 1, care: 1, msg: 1, report: 1, ambulance: 1, crew: 1, unit: 1, station: 1, hospital: 1, account: 1, facility: 1 },
    accounts,
    sessions,
    stations,
    ambulances,
    crews,
    units,
    stationShifts,
    centerShifts,
    clockIns,
    incidents,
    patients,
    orders,
    replacements,
    hospitals,
    facilities,
    reports,
    notices,
    handovers,
    audit,
    calls: [],
  }
}

// ---------- Calendar helpers (Asia/Ho_Chi_Minh) ----------

export { vnDate as localDate, currentSlot, shiftDate } from '../../lib/time'
