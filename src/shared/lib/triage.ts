// Triage catalogue and rules, copied from database v1.3 (doc/database/EmerAI_DB_Boot_Spec.md on
// branch feat/db-v1.3): triage_level (10.4), chief_complaint (10.1), triage_criterion (10.2).
// Seeded values still need review by a doctor before real use.
import type { Priority } from '@/shared/api/types'

export type Breathing = 'NORMAL' | 'ABNORMAL' | 'NOT_BREATHING' | 'UNKNOWN'
export type YesNoUnknown = 'YES' | 'NO' | 'UNKNOWN'

export const PRIORITIES: Priority[] = ['P1', 'P2', 'P3', 'P4']
export const PRIORITY_ORDER: Record<Priority, number> = { P1: 1, P2: 2, P3: 3, P4: 4 }

/** triage_level: what each level sets in motion. P4 sends no vehicle. */
export const TRIAGE_LEVEL: Record<
  Priority,
  {
    name: string
    dispatch: boolean
    minVehicle: 'ALS' | 'BLS' | null
    mode: 'HOT' | 'COLD' | null
    targetMin: number | null
  }
> = {
  P1: { name: 'Nguy kịch', dispatch: true, minVehicle: 'ALS', mode: 'HOT', targetMin: 15 },
  P2: { name: 'Khẩn cấp', dispatch: true, minVehicle: 'ALS', mode: 'HOT', targetMin: 40 },
  P3: {
    name: 'Cần xe, không khẩn',
    dispatch: true,
    minVehicle: 'BLS',
    mode: 'COLD',
    targetMin: 120,
  },
  P4: { name: 'Tư vấn', dispatch: false, minVehicle: null, mode: null, targetMin: null },
}

export const BREATHING_LABEL: Record<Breathing, string> = {
  NORMAL: 'Bình thường',
  ABNORMAL: 'Bất thường',
  NOT_BREATHING: 'Không thở',
  UNKNOWN: 'Chưa rõ',
}
export const YES_NO_LABEL: Record<YesNoUnknown, string> = {
  YES: 'Có',
  NO: 'Không',
  UNKNOWN: 'Chưa rõ',
}

export type Complaint = { code: string; name: string }
export const COMPLAINTS: Complaint[] = [
  { code: 'ARR', name: 'Nghi ngưng tim / ngưng thở' },
  { code: 'UNC', name: 'Bất tỉnh / ngất' },
  { code: 'BRE', name: 'Khó thở' },
  { code: 'CHE', name: 'Đau ngực' },
  { code: 'STR', name: 'Nghi đột quỵ (méo miệng, yếu liệt, nói khó)' },
  { code: 'CON', name: 'Co giật' },
  { code: 'ALG', name: 'Dị ứng / phản vệ' },
  { code: 'BLE', name: 'Chảy máu không do chấn thương' },
  { code: 'ABD', name: 'Đau bụng' },
  { code: 'HDA', name: 'Đau đầu' },
  { code: 'DIA', name: 'Rối loạn đường huyết' },
  { code: 'FEV', name: 'Sốt cao' },
  { code: 'POI', name: 'Ngộ độc / quá liều' },
  { code: 'PRE', name: 'Thai sản / chuyển dạ' },
  { code: 'PSY', name: 'Rối loạn tâm thần / hành vi' },
  { code: 'TRA', name: 'Tai nạn giao thông' },
  { code: 'FAL', name: 'Té ngã' },
  { code: 'INJ', name: 'Chấn thương khác (vết thương, gãy xương)' },
  { code: 'ASL', name: 'Bị tấn công / vết thương do bạo lực' },
  { code: 'BUR', name: 'Bỏng' },
  { code: 'MCI', name: 'Sự cố nhiều nạn nhân' },
  { code: 'DRO', name: 'Đuối nước' },
  { code: 'ELE', name: 'Điện giật' },
  { code: 'HTS', name: 'Say nắng / sốc nhiệt' },
  { code: 'ANI', name: 'Động vật cắn / côn trùng đốt' },
  { code: 'SIC', name: 'Bệnh khác / chưa rõ' },
]
export const complaintName = (code: string | null | undefined) =>
  COMPLAINTS.find((c) => c.code === code)?.name ?? ''

export type Criterion = { code: string; floor: Priority; text: string }
const c = (code: string, floor: Priority, text: string): Criterion => ({ code, floor, text })
export const CRITERIA: Criterion[] = [
  c('GEN-01', 'P1', 'Không tỉnh, gọi hỏi không đáp ứng'),
  c('GEN-02', 'P1', 'Không thở hoặc thở bất thường (thở ngáp, thở rít, ngừng từng cơn)'),
  c('GEN-03', 'P1', 'Chảy máu nặng không cầm được'),
  c('GEN-04', 'P1', 'Khó thở nặng: không nói được hết câu, tím tái'),
  c('GEN-05', 'P1', 'Dấu hiệu sốc: da lạnh, vã mồ hôi, lơ mơ'),
  c('GEN-06', 'P2', 'Lú lẫn hoặc thay đổi ý thức mới xuất hiện'),
  c('GEN-07', 'P2', 'Trẻ dưới 1 tuổi có biểu hiện bất thường'),
  c('GEN-08', 'P3', 'Người bệnh không tự đi lại được, cần xe vận chuyển'),
  c('ABD-01', 'P2', 'Đau bụng ở phụ nữ trong độ tuổi sinh đẻ kèm choáng váng'),
  c('ABD-02', 'P3', 'Đau bụng khác'),
  c('ALG-01', 'P1', 'Phản vệ: khó thở, sưng môi/lưỡi, choáng'),
  c('ALG-02', 'P3', 'Nổi mẩn, ngứa, không khó thở'),
  c('ANI-01', 'P2', 'Rắn cắn'),
  c('ANI-02', 'P2', 'Ong/côn trùng đốt nhiều vết'),
  c('ARR-01', 'P1', 'Không tỉnh và không thở bình thường (nghi ngưng tim)'),
  c('ASL-01', 'P1', 'Vết thương xuyên thấu vùng đầu, cổ, ngực hoặc bụng'),
  c('ASL-02', 'P2', 'Vết thương do bạo lực ở vị trí khác'),
  c('BLE-01', 'P2', 'Nôn ra máu hoặc đi cầu ra máu lượng nhiều'),
  c('BRE-01', 'P1', 'Khó thở kèm đau ngực hoặc phù mặt/môi'),
  c('BRE-02', 'P2', 'Khó thở vừa ở người có bệnh hen/COPD/tim mạch'),
  c('BRE-03', 'P3', 'Khó thở nhẹ, nói chuyện bình thường'),
  c('BUR-01', 'P1', 'Bỏng diện rộng hoặc bỏng mặt, đường thở'),
  c('BUR-02', 'P3', 'Bỏng diện nhỏ'),
  c('CHE-01', 'P1', 'Đau ngực kèm vã mồ hôi, khó thở hoặc ngất'),
  c('CHE-02', 'P2', 'Đau ngực ở người trên 35 tuổi hoặc có tiền sử tim mạch'),
  c('CHE-03', 'P3', 'Đau ngực khác, dấu hiệu sinh tồn ổn định theo mô tả'),
  c('CON-01', 'P1', 'Co giật kéo dài trên 5 phút hoặc nhiều cơn liên tiếp'),
  c('CON-02', 'P2', 'Co giật lần đầu, hoặc ở phụ nữ mang thai, hoặc sau chấn thương'),
  c('CON-03', 'P3', 'Đã hết co giật, tỉnh, có tiền sử động kinh'),
  c('DIA-01', 'P2', 'Nghi hạ đường huyết, không tự ăn uống được'),
  c('DRO-01', 'P1', 'Đuối nước (mọi trường hợp đã chìm trong nước)'),
  c('ELE-01', 'P1', 'Điện giật cao thế'),
  c('ELE-02', 'P2', 'Điện giật hạ thế, còn tỉnh'),
  c('FAL-01', 'P1', 'Ngã từ độ cao trên 3 mét'),
  c('FAL-02', 'P2', 'Người cao tuổi ngã không tự đứng dậy được'),
  c('FAL-03', 'P3', 'Ngã nhẹ, vết thương nhỏ'),
  c('FEV-01', 'P2', 'Sốt cao kèm cổ cứng, phát ban hoặc lừ đừ'),
  c('HDA-01', 'P2', 'Đau đầu đột ngột, dữ dội nhất từ trước tới nay'),
  c('HDA-02', 'P3', 'Đau đầu khác'),
  c('HTS-01', 'P2', 'Sốt cao kèm lú lẫn sau khi ở môi trường nóng'),
  c('INJ-01', 'P2', 'Gãy xương hở hoặc chi biến dạng'),
  c('INJ-02', 'P3', 'Vết thương phần mềm nhỏ'),
  c('MCI-01', 'P1', 'Sự cố từ 5 nạn nhân trở lên'),
  c('MCI-02', 'P2', 'Sự cố 2–4 nạn nhân'),
  c('POI-01', 'P2', 'Uống thuốc/hoá chất có chủ ý hoặc lượng lớn'),
  c('POI-02', 'P2', 'Ngộ độc thực phẩm nhiều người cùng lúc'),
  c('PRE-01', 'P1', 'Chuyển dạ kèm chảy máu nhiều, sa dây rốn hoặc thấy chi thai'),
  c('PRE-02', 'P2', 'Chuyển dạ, sắp sinh (cơn co dưới 2 phút/lần)'),
  c('PRE-03', 'P2', 'Đau bụng hoặc ra huyết khi đang mang thai'),
  c('PSY-01', 'P2', 'Có ý định hoặc hành vi gây hại bản thân/người khác'),
  c('PSY-02', 'P3', 'Kích động, không có nguy cơ gây hại tức thì'),
  c('SIC-01', 'P3', 'Người bệnh nằm liệt cần chuyển viện, không cấp tính'),
  c('STR-01', 'P1', 'Dấu hiệu đột quỵ khởi phát trong vòng 24 giờ'),
  c('STR-02', 'P2', 'Dấu hiệu đột quỵ khởi phát trên 24 giờ hoặc không rõ thời điểm'),
  c('TRA-01', 'P1', 'Va chạm tốc độ cao, bị văng khỏi xe hoặc kẹt trong xe'),
  c('TRA-02', 'P2', 'Bị thương do tai nạn giao thông, còn tỉnh'),
  c('TRA-03', 'P3', 'Va chạm nhẹ, tự đi lại được'),
  c('UNC-01', 'P2', 'Ngất đã tỉnh lại, trên 35 tuổi hoặc kèm đau ngực/khó thở'),
  c('UNC-02', 'P3', 'Ngất đã tỉnh lại, không triệu chứng kèm theo'),
]
export const criterion = (code: string) => CRITERIA.find((x) => x.code === code)
/** Criteria that apply to a complaint: its own ones first, then the general GEN-xx ones. */
export const criteriaFor = (complaint: string | null) => [
  ...CRITERIA.filter((x) => complaint && x.code.startsWith(`${complaint}-`)),
  ...CRITERIA.filter((x) => x.code.startsWith('GEN-')),
]

const moreUrgent = (a: Priority, b: Priority) => (PRIORITY_ORDER[a] <= PRIORITY_ORDER[b] ? a : b)

export type TriageInput = {
  address: string
  complaint: string | null
  breathing: Breathing | null
  conscious: YesNoUnknown | null
  bleeding?: YesNoUnknown | null
  criteria: string[]
}
export type TriageResult =
  | { ready: false; missing: string[] }
  | {
      ready: true
      /** Suggested level. */
      priority: Priority
      /** Least urgent level allowed without a written reason (rule R8). */
      floor: Priority
      /** Why: one line per rule that set the level. */
      basis: string[]
    }

/**
 * First triage of a call. It needs the address and the three basic questions (breathing,
 * conscious, severe bleeding); the complaint is optional. "Not breathing / abnormal", "not
 * conscious" or "severe bleeding" is Critical (GEN-01/02/03); "unknown" on breathing or
 * consciousness keeps the case at least Urgent until the caller can tell. Confirmed criteria raise
 * the floor. Without other signs the complaint's least urgent criterion sets the level, or "Cần xe,
 * không khẩn" when no complaint is chosen yet.
 */
export function computeTriage(t: TriageInput): TriageResult {
  const missing = [
    !t.address.trim() && 'địa chỉ',
    !t.breathing && 'thở',
    !t.conscious && 'còn tỉnh',
    !t.bleeding && 'chảy máu nặng',
  ].filter(Boolean) as string[]
  if (missing.length) return { ready: false, missing }
  const basis: string[] = []
  let floor: Priority | null = null
  const raise = (p: Priority, why: string) => {
    floor = floor ? moreUrgent(floor, p) : p
    basis.push(why)
  }
  if (t.breathing === 'NOT_BREATHING' || t.breathing === 'ABNORMAL')
    raise('P1', criterion('GEN-02')!.text)
  if (t.conscious === 'NO') raise('P1', criterion('GEN-01')!.text)
  if (t.bleeding === 'YES') raise('P1', criterion('GEN-03')!.text)
  if (t.breathing === 'UNKNOWN' || t.conscious === 'UNKNOWN')
    raise('P2', 'Chưa rõ tình trạng thở hoặc ý thức: tạm xếp tối thiểu Khẩn cấp, cần hỏi lại')
  for (const code of t.criteria) {
    const k = criterion(code)
    if (k) raise(k.floor, k.text)
  }
  const own = t.complaint ? CRITERIA.filter((x) => x.code.startsWith(`${t.complaint}-`)) : []
  const base = own.length
    ? own.reduce<Priority>(
        (p, x) => (PRIORITY_ORDER[x.floor] > PRIORITY_ORDER[p] ? x.floor : p),
        'P1',
      )
    : 'P3'
  const priority: Priority = floor ? moreUrgent(floor, base) : base
  if (!floor)
    basis.push(
      t.complaint
        ? `Lý do gọi "${complaintName(t.complaint)}", chưa có dấu hiệu nặng khác`
        : 'Chưa có dấu hiệu nặng',
    )
  return { ready: true, priority, floor: floor ?? 'P4', basis }
}

/** True when the chosen level is less urgent than the floor, so a reason is required (R8). */
export const belowFloor = (chosen: Priority, floor: Priority) =>
  PRIORITY_ORDER[chosen] > PRIORITY_ORDER[floor]
