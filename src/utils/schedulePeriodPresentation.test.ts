import { describe, expect, it } from 'vitest';
import { schedulePeriodExamples, schedulePeriodGroupDetail, schedulePeriodOptions } from './schedulePeriodPresentation';

describe('schedule period presentation', () => {
  const beforeSaturdaySend = new Date('2026-11-27T18:00:00Z');

  it('shows every period option and the actual next configured send rather than the first weekday in the list', () => {
    const preview = schedulePeriodExamples('02:15', [1, 6], '02:00', beforeSaturdaySend);
    expect(schedulePeriodOptions.map((option) => option.value)).toEqual([
      'YESTERDAY', 'TODAY_TO_NOW', 'MONTH_TO_DATE', 'AS_OF_RUN', 'BUSINESS_DAY'
    ]);
    expect(preview?.send).toContain('28 พ.ย. 2569 02:15');
    expect(preview?.options.YESTERDAY).toContain('27 พ.ย. 2569');
    expect(preview?.options.TODAY_TO_NOW).toContain('28 พ.ย. 2569');
    expect(preview?.options.MONTH_TO_DATE).toContain('1 พ.ย. 2569');
    expect(preview?.options.AS_OF_RUN).toContain('28 พ.ย. 2569');
    expect(preview?.options.BUSINESS_DAY).toBe('27 พ.ย. 2569 02:00 ถึงก่อน 28 พ.ย. 2569 02:00 น.');
  });

  it('selects the closed window before the same-day cutoff and handles month boundaries', () => {
    const preview = schedulePeriodExamples('01:30', [2], '02:00', new Date('2026-11-30T10:00:00Z'));
    expect(preview?.options.BUSINESS_DAY).toBe('29 พ.ย. 2569 02:00 ถึงก่อน 30 พ.ย. 2569 02:00 น.');
    expect(preview?.options.MONTH_TO_DATE).toContain('1 ธ.ค. 2569');
    expect(schedulePeriodExamples('26:00', [1], '02:00', beforeSaturdaySend)).toBeUndefined();
  });

  it('keeps snapshot reports distinct from the business day', () => {
    expect(schedulePeriodGroupDetail('AS_OF_DATE', 'BUSINESS_DAY', '02:15')).toContain('ณ วันที่ส่ง');
    expect(schedulePeriodGroupDetail('CURRENT_ONLY', 'BUSINESS_DAY', '02:15')).toContain('ไม่รองรับข้อมูลย้อนหลัง');
  });
});
