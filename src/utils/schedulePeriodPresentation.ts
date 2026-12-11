import type { ScheduleInput } from '@/api';

export type SchedulePeriodMode = 'DATE_RANGE' | 'AS_OF_DATE' | 'CURRENT_ONLY';
type SchedulePeriodPreset = ScheduleInput['periodPreset'];

const bangkokOffsetMs = 7 * 60 * 60 * 1000;
const weekdayLabels = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'] as const;
const thaiDate = new Intl.DateTimeFormat('th-TH', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

export const schedulePeriodOptions: { label: string; value: SchedulePeriodPreset }[] = [
  { label: 'ข้อมูลของวันก่อนวันที่ส่ง', value: 'YESTERDAY' },
  { label: 'ตั้งแต่ 00:00 ถึงเวลาส่ง', value: 'TODAY_TO_NOW' },
  { label: 'ตั้งแต่วันที่ 1 ของเดือนถึงเวลาส่ง', value: 'MONTH_TO_DATE' },
  { label: 'ข้อมูลล่าสุด ณ เวลาส่ง', value: 'AS_OF_RUN' },
  { label: 'สรุปตามวันธุรกิจ', value: 'BUSINESS_DAY' }
];

export function isScheduleTime(value: string | undefined): boolean {
  return value !== undefined && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}

// UTC setters operate on Bangkok wall-clock values here, so device timezone
// changes do not affect weekday selection or the cutoff date.
export function schedulePeriodExamples(localTime: string, daysOfWeek: number[], cutoff: string, now = new Date()) {
  if (!isScheduleTime(localTime) || !daysOfWeek.length) return undefined;
  const localNow = new Date(now.getTime() + bangkokOffsetMs);
  let next = atTime(localNow, localTime);
  for (let offset = 0; offset <= 7; offset++) {
    if (daysOfWeek.includes(next.getUTCDay()) && next > localNow) break;
    if (offset === 7) return undefined;
    next = addDays(next, 1);
  }

  const previous = addDays(next, -1);
  const monthStart = new Date(next);
  monthStart.setUTCDate(1);
  let businessDay = 'ระบุเวลาตัดยอดเพื่อดูช่วงวันธุรกิจ';
  if (isScheduleTime(cutoff)) {
    let end = atTime(next, cutoff);
    if (end > next) end = addDays(end, -1);
    const start = addDays(end, -1);
    businessDay = `${thaiDate.format(start)} ${cutoff} ถึงก่อน ${thaiDate.format(end)} ${cutoff} น.`;
  }

  const nextLabel = thaiDate.format(next);
  return {
    send: `วัน${weekdayLabels[next.getUTCDay()]} ${nextLabel} ${localTime} น. (เวลาไทย)`,
    options: {
      YESTERDAY: `${thaiDate.format(previous)} ทั้งวัน (00:00 ถึงก่อน ${nextLabel} 00:00 น.)`,
      TODAY_TO_NOW: `${nextLabel} ตั้งแต่ 00:00 น. ถึงรอบส่ง ${localTime} น.`,
      MONTH_TO_DATE: `${thaiDate.format(monthStart)} 00:00 น. ถึงรอบส่ง ${nextLabel} ${localTime} น.`,
      AS_OF_RUN: `รอบส่ง ${nextLabel} ${localTime} น. สำหรับรายงานแบบวันที่ ใช้ข้อมูลวันที่ ${nextLabel}`,
      BUSINESS_DAY: businessDay
    } satisfies Record<SchedulePeriodPreset, string>
  };
}

function atTime(day: Date, time: string): Date {
  const result = new Date(day);
  const [hour, minute] = time.split(':').map(Number);
  result.setUTCHours(hour!, minute!, 0, 0);
  return result;
}

function addDays(value: Date, days: number): Date {
  const result = new Date(value);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function schedulePeriodGroupDetail(mode: SchedulePeriodMode, preset: SchedulePeriodPreset, localTime: string): string {
  if (mode === 'CURRENT_ONLY') return `ใช้ข้อมูลล่าสุด ณ รอบส่ง ${localTime} น. และไม่รองรับข้อมูลย้อนหลัง`;
  if (mode === 'AS_OF_DATE') return preset === 'YESTERDAY' ? 'ใช้ข้อมูล ณ วันก่อนวันที่ส่ง' : 'ใช้ข้อมูล ณ วันที่ส่ง';
  if (preset === 'BUSINESS_DAY') return 'ใช้วันธุรกิจล่าสุดที่ปิดยอดแล้ว';
  if (preset === 'YESTERDAY') return 'ใช้ข้อมูลของวันก่อนวันที่ส่ง';
  if (preset === 'MONTH_TO_DATE') return 'ใช้ข้อมูลตั้งแต่วันที่ 1 ของเดือนถึงเวลาส่ง';
  return 'ใช้ข้อมูลตั้งแต่ 00:00 ถึงเวลาส่ง';
}
