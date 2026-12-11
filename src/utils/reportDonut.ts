import type { DashboardMetric, DashboardVisualization, ReportKey } from '@/api';
import { buildChartPresentation } from './chartPresentation';

export const chartColors = [
  '#2563eb', '#c2410c', '#7e22ce', '#047857', '#be185d',
  '#a16207', '#0e7490', '#b91c1c', '#4d7c0f', '#4338ca'
];

export const darkChartColors = [
  '#60a5fa', '#fb923c', '#c084fc', '#34d399', '#f472b6',
  '#facc15', '#22d3ee', '#f87171', '#a3e635', '#a5b4fc'
];

const donutSources: Record<ReportKey, string> = {
  sales_goods_services: 'top_products',
  sales_bill_discount: 'bill_discount_amount_trend',
  sales_item_loss: 'loss_amount_trend',
  purchase_goods_payables: 'top_suppliers',
  gross_profit_by_product: 'top_profit_products',
  gross_profit_by_ar_customer: 'top_profit_customers',
  stock_balance: 'top_stock_value',
  stock_balance_nonnegative: 'top_stock_value',
  stock_reorder: 'reorder_shortage_ratio',
  ar_customer_movement: 'customer_debit_credit',
  ar_debt_receipt: 'debt_receipt_methods',
  cash_bank_receipts: 'cash_receipt_methods',
  cash_bank_payments: 'cash_payment_methods'
};

interface DonutSlice {
  label: string;
  value: number;
  share: number;
}

interface ReportDonut {
  title: string;
  unit: DashboardMetric['unit'];
  note: string;
  slices: DonutSlice[];
}

export function buildReportDonut(reportKey: ReportKey, visualizations: DashboardVisualization[]): ReportDonut | undefined {
  const source = visualizations.find((visualization) => visualization.key === donutSources[reportKey]);
  if (!source) return undefined;
  const { status, series } = buildChartPresentation(source);
  const reorder = reportKey === 'stock_reorder';
  const movement = reportKey === 'ar_customer_movement';
  const model: ReportDonut = {
    title: reorder ? 'สัดส่วนสินค้าตามระดับที่ขาด' : movement ? 'สัดส่วนยอดเพิ่มตามลูกหนี้' : `สัดส่วน · ${source.title}`,
    unit: reorder ? 'COUNT' : source.unit,
    note: reorder ? 'นับจำนวนสินค้าจากรายการจัดอันดับที่แสดง'
      : source.intent === 'RANKING' || movement ? 'คำนวณจากค่าบวกของรายการจัดอันดับที่แสดง'
        : source.intent === 'TREND' ? 'สัดส่วนยอดตามช่วงวันที่ที่แสดง' : 'คำนวณจากช่องทางที่มียอดเป็นค่าบวก',
    slices: []
  };
  if (status !== 'READY') return model;
  const values = series[0]?.values ?? [];
  const rows = reorder ? shortageBands(values) : source.categories.map((label, index) => ({ label, value: values[index] ?? 0 }));
  const positive = rows.filter(({ value }) => value > 0);
  const total = positive.reduce((sum, { value }) => sum + value, 0);
  if (!Number.isFinite(total)) return model;
  model.slices = positive.map((item) => ({ ...item, share: item.value / total }));
  return model;
}

function shortageBands(values: Array<number | null>) {
  const bands = [
    { label: 'ขาดตั้งแต่ 100%', value: 0 },
    { label: 'ขาด 50% ถึงต่ำกว่า 100%', value: 0 },
    { label: 'ขาดต่ำกว่า 50%', value: 0 }
  ];
  for (const value of values) {
    if (value === null || value <= 0) continue;
    if (value >= 100) bands[0]!.value++;
    else if (value >= 50) bands[1]!.value++;
    else bands[2]!.value++;
  }
  return bands;
}
