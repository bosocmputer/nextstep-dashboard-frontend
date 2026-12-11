<script setup lang="ts">
import { computed } from 'vue';
import { formatReportCell, presentationFor } from '@/utils/reportPresentation';

type BillLine = {
  lineNumber: number;
  itemCode: string | null;
  itemName: string | null;
  quantity: string | null;
  unitCode: string | null;
  amount: string | null;
  loss: boolean;
};

const props = defineProps<{ row: Record<string, unknown> }>();
const emit = defineEmits<{ close: [] }>();
const lines = computed<BillLine[]>(() => {
  if (typeof props.row.bill_lines !== 'string') return [];
  try {
    const decoded: unknown = JSON.parse(props.row.bill_lines);
    return Array.isArray(decoded) ? decoded : [];
  } catch {
    return [];
  }
});
const amountColumn = presentationFor('sales_item_loss', ['sales_amount_ex_vat'])[0]!;
</script>

<template>
  <Dialog :visible="true" modal :header="`รายละเอียดบิล ${row.doc_no}`" class="responsive-dialog" :style="{ width: '52rem' }" @update:visible="(value) => { if (!value) emit('close'); }">
    <dl class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
      <div><dt class="text-muted-color">วันที่และเวลา</dt><dd class="m-0">{{ row.doc_date }} {{ row.doc_time }}</dd></div>
      <div><dt class="text-muted-color">ลูกค้า</dt><dd class="m-0">{{ row.cust_name || row.cust_code || '—' }} <span v-if="row.cust_name && row.cust_code">({{ row.cust_code }})</span></dd></div>
      <div><dt class="text-muted-color">สาขา</dt><dd class="m-0">{{ row.branch_code || '—' }}</dd></div>
    </dl>
    <p v-if="row.bill_discount_amount" class="mb-4">
      ส่วนลดท้ายบิล {{ formatReportCell(row.bill_discount_amount, amountColumn) }} บาท
      <span v-if="row.discount_word">({{ row.discount_word }})</span>
      · ยอดสุทธิ {{ formatReportCell(row.bill_total_amount, amountColumn) }} บาท
    </p>
    <DataTable v-if="lines.length" :value="lines" striped-rows scrollable>
      <Column field="itemCode" header="รหัสสินค้า" />
      <Column field="itemName" header="สินค้า">
        <template #body="{ data }"><span>{{ data.itemName }}</span> <Tag v-if="data.loss" severity="danger" value="ขายขาดทุน" /></template>
      </Column>
      <Column field="quantity" header="จำนวน" />
      <Column field="unitCode" header="หน่วย" />
      <Column field="amount" header="ยอดขายก่อน VAT">
        <template #body="{ data }">{{ formatReportCell(data.amount, amountColumn) }}</template>
      </Column>
    </DataTable>
    <Message v-else severity="info" :closable="false">ไม่พบรายการสินค้าในบิลจากข้อมูลรอบนี้</Message>
  </Dialog>
</template>
