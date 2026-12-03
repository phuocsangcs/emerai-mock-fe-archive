import type { Incident } from '@/shared/api/types'
import { priorityLabel } from '@/shared/ui/PriorityChip'
import type { FieldItem } from '@/shared/ui/Fields'
import { formatPhone } from './format'
import { BREATHING_LABEL, complaintName, criterion, YES_NO_LABEL } from './triage'

/** "Nguyễn Văn Bình · Con trai · 0903 456 218": the caller in one line, phone written out in full. */
export const callerOf = (i: Pick<Incident, 'callerName' | 'callerRelation' | 'callerPhone'>) =>
  [
    i.callerName,
    i.callerRelation && i.callerRelation[0].toUpperCase() + i.callerRelation.slice(1).toLowerCase(),
    formatPhone(i.callerPhone),
  ]
    .filter(Boolean)
    .join(' · ')

/** Symptoms written per patient ("Bệnh nhân 1: … · Bệnh nhân 2: …") become one line each. */
export const symptomLines = (s: string) =>
  s ? s.split(/\s+·\s+(?=(?:Bệnh nhân|Nạn nhân)\s*\d)/) : []

/** "Thở: Không thở · Còn tỉnh: Không": the protocol's basic questions in one line. */
export function basicAnswers(i: Pick<Incident, 'breathing' | 'conscious' | 'severeBleeding'>) {
  return [
    i.breathing && `Thở: ${BREATHING_LABEL[i.breathing].toLowerCase()}`,
    i.conscious && `Còn tỉnh: ${YES_NO_LABEL[i.conscious].toLowerCase()}`,
    i.severeBleeding && `Chảy máu nặng: ${YES_NO_LABEL[i.severeBleeding].toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Everything known about a case, in the same order on every screen that shows it (dispatcher,
 * crew, hospital). Empty facts are left out.
 */
export function caseFacts(i: Incident, opts: { caller?: boolean } = {}): FieldItem[] {
  const items: (FieldItem | false)[] = [
    { label: 'Địa chỉ', value: i.address },
    opts.caller !== false && { label: 'Người gọi', value: callerOf(i) },
    { label: 'Lý do gọi', value: complaintName(i.complaintCode) || i.title },
    !!i.reason && { label: 'Lời người gọi', value: i.reason },
    !!basicAnswers(i) && { label: 'Tình trạng ban đầu', value: basicAnswers(i) },
    {
      label: 'Mức ưu tiên',
      value: `${priorityLabel[i.priority]}${i.priorityOverrideReason ? ` · hạ mức vì: ${i.priorityOverrideReason}` : ''}`,
    },
    i.criteria.length > 0 && {
      label: 'Tiêu chí đã xác nhận',
      value: i.criteria.map((c) => criterion(c)?.text ?? c),
    },
    { label: 'Triệu chứng', value: symptomLines(i.symptoms) },
    !!i.hazards && { label: 'Nguy hiểm tại hiện trường', value: i.hazards },
    !!i.dispatcherNote && { label: 'Ghi chú của điều phối viên', value: i.dispatcherNote },
    !!i.adviceGiven && { label: 'Hướng dẫn qua điện thoại', value: i.adviceGiven },
    i.status === 'CANCELLED' && {
      label: 'Lý do huỷ',
      value: `${i.cancelReason}${i.cancelNote ? ' · ' + i.cancelNote : ''}`,
    },
    i.status === 'CLOSED' && !!i.closeNote && { label: 'Ghi chú khi đóng', value: i.closeNote },
  ]
  return items.filter(Boolean) as FieldItem[]
}
