import { describe, expect, it } from 'vitest';
import type { DashboardVisualization } from '@/api';
import { buildReportDonut, chartColors } from './reportDonut';

const stock: DashboardVisualization = {
  key: 'top_stock_value', title: 'มูลค่าสต็อก', intent: 'RANKING', unit: 'THB',
  categories: ['A', 'B', 'C', 'D'],
  series: [{ key: 'value', label: 'มูลค่า', values: ['1,000', '-200', '250', '0'] }]
};

describe('report donut', () => {
  it('shows shares of the displayed positive amounts without counting negative stock as a positive slice', () => {
    const model = buildReportDonut('stock_balance', [stock]);
    expect(model?.slices.map(({ label, value, share }) => [label, value, share])).toEqual([['A', 1000, 0.8], ['C', 250, 0.2]]);
    expect(model?.note).toContain('ค่าบวก');
  });

  it('leaves missing or all-zero data empty and does not silently calculate an incomplete breakdown', () => {
    expect(buildReportDonut('stock_balance', [])).toBeUndefined();
    for (const values of [['0', '0', '0', '0'], ['1', '', '0', '0']]) {
      expect(buildReportDonut('stock_balance', [{ ...stock, series: [{ key: 'value', label: 'มูลค่า', values }] }])?.slices).toEqual([]);
    }
  });

  it('groups reorder percentages by counting products instead of adding unlike percentages', () => {
    const model = buildReportDonut('stock_reorder', [{
      ...stock, key: 'reorder_shortage_ratio', unit: 'PERCENT',
      series: [{ key: 'value', label: 'ขาด', values: ['110', '50', '20', '0'] }]
    }]);
    expect(model?.unit).toBe('COUNT');
    expect(model?.slices.map(({ value }) => value)).toEqual([1, 1, 1]);
  });

  it('uses distinct adjacent line and doughnut colors', () => {
    expect(new Set(chartColors).size).toBe(chartColors.length);
    expect(chartColors.length).toBeGreaterThanOrEqual(10);
  });
});
