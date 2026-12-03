// Scripted calls for the demo: the team has not built call audio and live AI listening yet, so the
// intake screen plays one of these conversations in both modes. With the Spring Boot backend, what the
// dispatcher saves from them (case, triage, caller, orders) is stored in the database as usual.

import type { CallView, Extraction } from '../views'

export type Script = {
  lines: { t: number; speaker: 'DISPATCHER' | 'CALLER'; text: string }[]
  extractions: (Omit<Extraction, 'id'> & { t: number })[]
  phone: string
  geocoded: NonNullable<CallView['geocoded']>
  record: NonNullable<CallView['matchedRecord']> & { t: number }
}

// Two scripted calls. The AI keeps listening after the case is created, so later lines bring new
// facts (scene access, medical history) as suggestions for fields already filled.
export const SCRIPTS: Script[] = [
  {
    phone: '0903456218',
    lines: [
      { t: 0, speaker: 'DISPATCHER', text: 'Tổng đài cấp cứu xin nghe, anh cần hỗ trợ gì?' },
      {
        t: 3,
        speaker: 'CALLER',
        text: 'Bố tôi tự nhiên ngã quỵ, không thở nữa… nhà tôi ở 125 Lý Thường Kiệt, gần chợ…',
      },
      {
        t: 11,
        speaker: 'DISPATCHER',
        text: 'Ông có còn ý thức không? Anh đặt tay lên ngực ông xem còn thở không.',
      },
      { t: 17, speaker: 'CALLER', text: 'Không, ông không phản ứng gì cả, môi tím lại rồi.' },
      {
        t: 24,
        speaker: 'DISPATCHER',
        text: 'Ông có chảy máu ở đâu không? Có mấy người cần cấp cứu?',
      },
      {
        t: 27,
        speaker: 'CALLER',
        text: 'Không chảy máu. Chỉ bố tôi thôi. Tôi là con trai, tên Huy.',
      },
      {
        t: 36,
        speaker: 'DISPATCHER',
        text: 'Anh Huy, tôi đang điều xe. Anh đặt ông nằm ngửa trên nền cứng, tôi hướng dẫn anh ép tim.',
      },
      { t: 44, speaker: 'CALLER', text: 'Dạ, tôi đặt ông xuống sàn rồi.' },
      {
        t: 48,
        speaker: 'DISPATCHER',
        text: 'Đặt hai tay giữa ngực, ấn mạnh và nhanh, khoảng hai lần mỗi giây. Đếm to theo tôi.',
      },
      {
        t: 57,
        speaker: 'CALLER',
        text: 'Hẻm nhà tôi nhỏ lắm, xe lớn chỉ vào được tới đầu hẻm thôi.',
      },
      { t: 64, speaker: 'DISPATCHER', text: 'Được, tôi báo kíp. Ông có bệnh gì từ trước không?' },
      { t: 68, speaker: 'CALLER', text: 'Ông bị cao huyết áp, năm ngoái có đặt stent tim.' },
    ],
    extractions: [
      {
        t: 7,
        field: 'location',
        label: 'Địa chỉ',
        value: '125 Lý Thường Kiệt, P.7, Q.10',
        confidence: 0.92,
        quote: '…nhà tôi ở 125 Lý Thường Kiệt, gần chợ…',
        at: '00:03',
      },
      {
        t: 8,
        field: 'reason',
        label: 'Lời người gọi',
        value: 'Bố ngã quỵ, không thở',
        confidence: 0.9,
        quote: '…bố tôi tự nhiên ngã quỵ, không thở nữa…',
        at: '00:03',
      },
      {
        t: 12,
        field: 'complaint',
        label: 'Lý do gọi',
        value: 'ARR',
        confidence: 0.88,
        quote: '…ngã quỵ, không thở nữa…',
        at: '00:03',
      },
      {
        t: 19,
        field: 'breathing',
        label: 'Tình trạng thở',
        value: 'NOT_BREATHING',
        confidence: 0.9,
        quote: '…không thở nữa…',
        at: '00:03',
      },
      {
        t: 19,
        field: 'conscious',
        label: 'Còn tỉnh',
        value: 'NO',
        confidence: 0.91,
        quote: '…ông không phản ứng gì cả…',
        at: '00:17',
      },
      {
        t: 21,
        field: 'symptoms',
        label: 'Triệu chứng',
        value: 'Bất tỉnh, ngừng thở, tím tái',
        confidence: 0.88,
        quote: '…môi tím lại rồi…',
        at: '00:17',
      },
      {
        t: 28,
        field: 'bleeding',
        label: 'Chảy máu nặng',
        value: 'NO',
        confidence: 0.88,
        quote: '…không chảy máu…',
        at: '00:27',
      },
      {
        t: 29,
        field: 'patients',
        label: 'Số bệnh nhân',
        value: '1',
        confidence: 0.81,
        quote: '…chỉ bố tôi thôi…',
        at: '00:27',
      },
      {
        t: 30,
        field: 'callerRelation',
        label: 'Quan hệ với bệnh nhân',
        value: 'Con trai',
        confidence: 0.84,
        quote: '…tôi là con trai…',
        at: '00:27',
      },
      {
        t: 30,
        field: 'callerName',
        label: 'Họ tên người gọi',
        value: 'Huy',
        confidence: 0.7,
        quote: '…tên Huy…',
        at: '00:27',
      },
      {
        t: 31,
        field: 'criteria',
        label: 'Tiêu chí phân loại',
        value: 'ARR-01',
        confidence: 0.86,
        quote: '…không phản ứng gì cả… không thở nữa…',
        at: '00:17',
      },
      {
        t: 59,
        field: 'hazards',
        label: 'Nguy hiểm, lối vào hiện trường',
        value: 'Hẻm nhỏ, xe lớn chỉ vào được tới đầu hẻm',
        confidence: 0.85,
        quote: '…xe lớn chỉ vào được tới đầu hẻm thôi…',
        at: '00:57',
      },
      {
        t: 70,
        field: 'symptoms',
        label: 'Triệu chứng',
        value: 'Bất tỉnh, ngừng thở, tím tái · tiền sử tăng huyết áp, đặt stent tim năm 2025',
        confidence: 0.83,
        quote: '…cao huyết áp, năm ngoái có đặt stent tim…',
        at: '01:08',
      },
    ],
    geocoded: {
      address: '125 Lý Thường Kiệt, Phường 7, Quận 10',
      location: { lat: 10.7629, lng: 106.6602 },
      accuracyM: 15,
    },
    record: { t: 31, name: 'Trần Văn Bình', age: 61, visits: 2 },
  },
  {
    phone: '0918204771',
    lines: [
      { t: 0, speaker: 'DISPATCHER', text: 'Tổng đài cấp cứu xin nghe, chị cần hỗ trợ gì?' },
      { t: 3, speaker: 'CALLER', text: 'Mẹ tôi đau ngực dữ dội, vã mồ hôi, ở số 56 Ba Tháng Hai…' },
      { t: 10, speaker: 'DISPATCHER', text: 'Bà bao nhiêu tuổi, đau từ lúc nào?' },
      {
        t: 14,
        speaker: 'CALLER',
        text: 'Mẹ tôi 67 tuổi, đau khoảng 20 phút rồi, lan ra tay trái.',
      },
      {
        t: 20,
        speaker: 'DISPATCHER',
        text: 'Bà còn tỉnh không? Thở có bình thường không? Có chảy máu không?',
      },
      {
        t: 24,
        speaker: 'CALLER',
        text: 'Còn tỉnh, nói chuyện được, thở hơi mệt thôi, không chảy máu. Tôi là con gái.',
      },
      {
        t: 34,
        speaker: 'DISPATCHER',
        text: 'Chị cho bà ngồi nghỉ, nới lỏng quần áo, không cho bà đi lại.',
      },
      {
        t: 40,
        speaker: 'CALLER',
        text: 'Dạ. Mẹ tôi có thuốc ngậm dưới lưỡi bác sĩ kê, có cho dùng không?',
      },
      { t: 47, speaker: 'DISPATCHER', text: 'Chị đọc giúp tôi tên thuốc trên hộp.' },
      { t: 53, speaker: 'CALLER', text: 'Nitroglycerin. Nhà tôi ở lầu 3, không có thang máy.' },
      {
        t: 61,
        speaker: 'DISPATCHER',
        text: 'Tôi báo kíp mang cáng. Chị mở sẵn cửa và cho người đứng chờ dưới nhà.',
      },
    ],
    extractions: [
      {
        t: 5,
        field: 'reason',
        label: 'Lời người gọi',
        value: 'Mẹ đau ngực dữ dội',
        confidence: 0.91,
        quote: '…mẹ tôi đau ngực dữ dội…',
        at: '00:03',
      },
      {
        t: 6,
        field: 'location',
        label: 'Địa chỉ',
        value: '56 Ba Tháng Hai, P.12, Q.10',
        confidence: 0.9,
        quote: '…ở số 56 Ba Tháng Hai…',
        at: '00:03',
      },
      {
        t: 12,
        field: 'complaint',
        label: 'Lý do gọi',
        value: 'CHE',
        confidence: 0.93,
        quote: '…đau ngực dữ dội…',
        at: '00:03',
      },
      {
        t: 16,
        field: 'symptoms',
        label: 'Triệu chứng',
        value: 'Nữ 67 tuổi, đau ngực lan tay trái 20 phút, vã mồ hôi',
        confidence: 0.87,
        quote: '…đau khoảng 20 phút rồi, lan ra tay trái…',
        at: '00:14',
      },
      {
        t: 25,
        field: 'conscious',
        label: 'Còn tỉnh',
        value: 'YES',
        confidence: 0.9,
        quote: '…còn tỉnh, nói chuyện được…',
        at: '00:24',
      },
      {
        t: 25,
        field: 'breathing',
        label: 'Tình trạng thở',
        value: 'NORMAL',
        confidence: 0.72,
        quote: '…thở hơi mệt thôi…',
        at: '00:24',
      },
      {
        t: 25,
        field: 'bleeding',
        label: 'Chảy máu nặng',
        value: 'NO',
        confidence: 0.9,
        quote: '…không chảy máu…',
        at: '00:24',
      },
      {
        t: 26,
        field: 'patients',
        label: 'Số bệnh nhân',
        value: '1',
        confidence: 0.83,
        quote: '…mẹ tôi…',
        at: '00:03',
      },
      {
        t: 26,
        field: 'callerRelation',
        label: 'Quan hệ với bệnh nhân',
        value: 'Con gái',
        confidence: 0.86,
        quote: '…tôi là con gái…',
        at: '00:24',
      },
      {
        t: 28,
        field: 'criteria',
        label: 'Tiêu chí phân loại',
        value: 'CHE-01, CHE-02',
        confidence: 0.8,
        quote: '…đau ngực dữ dội, vã mồ hôi… 67 tuổi…',
        at: '00:14',
      },
      {
        t: 55,
        field: 'hazards',
        label: 'Nguy hiểm, lối vào hiện trường',
        value: 'Lầu 3, không có thang máy, cần mang cáng',
        confidence: 0.88,
        quote: '…nhà tôi ở lầu 3, không có thang máy…',
        at: '00:53',
      },
      {
        t: 56,
        field: 'symptoms',
        label: 'Triệu chứng',
        value:
          'Nữ 67 tuổi, đau ngực lan tay trái 20 phút, vã mồ hôi · có Nitroglycerin ngậm dưới lưỡi do bác sĩ kê',
        confidence: 0.84,
        quote: '…Nitroglycerin…',
        at: '00:53',
      },
    ],
    geocoded: {
      address: '56 Ba Tháng Hai, Phường 12, Quận 10',
      location: { lat: 10.7695, lng: 106.6765 },
      accuracyM: 20,
    },
    record: { t: 29, name: 'Ngô Thị Tuyết', age: 67, visits: 1 },
  },
]

/** A stable script for a call: mock call ids are numbered, backend ids are UUIDs. */
export function scriptFor(callId: string): Script {
  const digits = callId.replace(/\D/g, '')
  const n = /^[0-9a-f-]{36}$/i.test(callId)
    ? [...callId].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)
    : Number(digits) + 1
  return SCRIPTS[n % SCRIPTS.length]
}

/** What the AI has heard and extracted so far, from the call start to now (or to its end). */
export function playScript(script: Script, startedAt: string, endedAt: string | null) {
  const end = endedAt ? Date.parse(endedAt) : Date.now()
  const t = (end - Date.parse(startedAt)) / 1000
  const extractions: Extraction[] = script.extractions
    .filter((e) => e.t <= t)
    .map(({ t: at, ...e }) => ({ ...e, id: `${e.field}@${at}` }))
  return {
    elapsedSec: Math.floor(t),
    analysing: t < script.lines.at(-1)!.t + 4,
    transcript: script.lines
      .filter((l) => l.t <= t)
      .map(({ speaker, text }) => ({ speaker, text })),
    extractions,
    geocoded: extractions.some((e) => e.field === 'location') ? script.geocoded : null,
    callerPhone: script.phone,
    matchedRecord: t >= script.record.t ? (({ t: _t, ...x }) => x)(script.record) : null,
  }
}
