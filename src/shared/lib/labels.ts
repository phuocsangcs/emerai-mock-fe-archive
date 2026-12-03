import type { AmbulanceType, HospitalLoad, IncidentPhase, OrderStatus, UnitStatus } from '@/shared/api/types'
import type { Tone } from '@/shared/ui/tones'

type L = { label: string; tone: Tone }

/** ALS = Advanced Life Support, BLS = Basic Life Support. Shown in Vietnamese, never as the code. */
export const AMBULANCE_TYPE: Record<AmbulanceType, string> = { ALS: 'Hồi sức nâng cao', BLS: 'Cấp cứu cơ bản' }

export const UNIT_STATUS: Record<UnitStatus, L> = {
  AVAILABLE: { label: 'Sẵn sàng', tone: 'success' },
  DISPATCHED: { label: 'Đang điều động', tone: 'info' },
  ON_SCENE: { label: 'Tại hiện trường', tone: 'onScene' },
  TRANSPORTING: { label: 'Đang chuyển viện', tone: 'warning' },
  RETURNING: { label: 'Đang về trạm', tone: 'tertiary' },
  AWAITING_CHECK: { label: 'Về trạm · chờ kiểm tra', tone: 'caution' },
  FORCE_MAJEURE: { label: 'Bất khả kháng', tone: 'error' },
  OFFLINE: { label: 'Ngoại tuyến', tone: 'neutral' },
}

export const PHASE: Record<IncidentPhase, L> = {
  AWAITING_DISPATCH: { label: 'Chờ điều xe', tone: 'caution' },
  DISPATCHED: { label: 'Đang điều động', tone: 'info' },
  ON_SCENE: { label: 'Tại hiện trường', tone: 'onScene' },
  TRANSPORTING: { label: 'Đang chuyển viện', tone: 'warning' },
  AWAITING_CLOSE: { label: 'Chờ đóng ca', tone: 'success' },
  CLOSED: { label: 'Đã đóng', tone: 'neutral' },
  CANCELLED: { label: 'Đã huỷ', tone: 'error' },
}

export const ORDER_STATUS: Record<OrderStatus, L> = {
  SENT: { label: 'Chờ kíp nhận lệnh', tone: 'caution' },
  EN_ROUTE: { label: 'Đang đến', tone: 'info' },
  ON_SCENE: { label: 'Tại hiện trường', tone: 'onScene' },
  TRANSPORTING: { label: 'Đang chuyển viện', tone: 'warning' },
  AT_HOSPITAL: { label: 'Đã đến bệnh viện', tone: 'warning' },
  COMPLETED: { label: 'Hoàn tất', tone: 'success' },
  SUPERSEDED: { label: 'Đã thay thế', tone: 'error' },
  CANCELLED: { label: 'Đã huỷ', tone: 'neutral' },
}

export const LOAD: Record<HospitalLoad, L & { short: string }> = {
  NORMAL: { label: 'Nhận bình thường', short: 'Bình thường', tone: 'success' },
  BUSY: { label: 'Hạn chế', short: 'Đông', tone: 'caution' },
  OVERLOADED: { label: 'Quá tải', short: 'Quá tải', tone: 'error' },
  SUSPENDED: { label: 'Tạm ngưng nhận', short: 'Tạm ngưng', tone: 'neutral' },
}

export const SLOT_LABEL = { 1: 'Ca 1 · 06:00–14:00', 2: 'Ca 2 · 14:00–22:00', 3: 'Ca 3 · 22:00–06:00' } as const
export const SLOT_SHORT = { 1: '06–14', 2: '14–22', 3: '22–06' } as const

export const OUTCOME = {
  HANDED_OVER: 'Đã bàn giao tại bệnh viện',
  TREATED_ON_SCENE: 'Đã xử trí xong tại hiện trường',
  NO_PATIENT: 'Hiện trường không có bệnh nhân',
  REFUSED: 'Bệnh nhân từ chối vận chuyển',
  DECEASED: 'Tử vong trước khi đến bệnh viện',
} as const

export const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
export const WEEKDAY_LONG = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

/** AVPU scale of consciousness (care_record.consciousness_level). */
export const AVPU: Record<import('@/shared/api/types').Avpu, string> = {
  ALERT: 'Tỉnh',
  VOICE: 'Đáp ứng lời nói',
  PAIN: 'Đáp ứng đau',
  UNRESPONSIVE: 'Không đáp ứng',
}

/** Patient condition at handover (handover.patient_condition). */
export const PATIENT_CONDITION: Record<import('@/shared/api/types').PatientCondition, string> = {
  STABLE: 'Ổn định',
  IMPROVED: 'Cải thiện',
  UNCHANGED: 'Không thay đổi',
  DETERIORATED: 'Xấu đi',
  CRITICAL: 'Nguy kịch',
  DECEASED: 'Tử vong',
}

export const HANDOVER_STATUS: Record<import('@/shared/api/types').Handover['status'], string> = {
  PENDING: 'Chờ bệnh viện ký nhận',
  COMPLETED: 'Đã ký nhận',
  DISPUTED: 'Bệnh viện không đồng ý',
}
