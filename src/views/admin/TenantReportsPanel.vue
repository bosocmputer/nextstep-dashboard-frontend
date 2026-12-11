<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { adminApi, type AdminReportCatalog, type AdminTenantReportInput, type AdminTenantReportPlan, type AdminTenantReportResult, type ReportKey } from '@/api';
import { newIdempotencyKey } from '@/api/client';
import { loadAdminReportCatalog } from '@/stores/reportCatalog';
import { errorMessage, metricLabel } from '@/utils/format';
import { statusLabel } from '@/utils/status';

const props = defineProps<{ tenantId: string }>();
const catalog = ref<AdminReportCatalog>();
const reportKey = ref<ReportKey>();
const projection = ref<AdminTenantReportInput['projection']>('SUMMARY');
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date());
const dateFrom = ref(today);
const dateTo = ref(today);
const plan = ref<AdminTenantReportPlan>();
const result = ref<AdminTenantReportResult>();
const error = ref('');
const requesting = ref(false);
const controller = new AbortController();
let nextPoll: ReturnType<typeof setTimeout> | undefined;
let runAction: { fingerprint: string; key: string } | undefined;
const definition = computed(() => catalog.value?.data.find((report) => report.reportKey === reportKey.value));
const dateRange = computed(() => definition.value?.periodMode === 'DATE_RANGE');
const currentOnly = computed(() => definition.value?.periodMode === 'CURRENT_ONLY');
const activeRun = computed(() => ['QUEUED', 'CLAIMED', 'RUNNING'].includes(result.value?.run.status ?? ''));
const busy = computed(() => requesting.value || activeRun.value);
const canQuery = computed(() => Boolean(definition.value && (currentOnly.value || (dateTo.value && (!dateRange.value || (dateFrom.value && dateFrom.value <= dateTo.value))))));
const columns = computed(() => [...new Set((result.value?.rows ?? []).flatMap(Object.keys))].filter((key) => !key.startsWith('_')));

onMounted(async () => {
  try {
    catalog.value = await loadAdminReportCatalog();
    reportKey.value = catalog.value.data[0]?.reportKey;
  } catch (cause) {
    error.value = errorMessage(cause);
  }
});
onBeforeUnmount(() => {
  controller.abort();
  clearTimeout(nextPoll);
});
watch([reportKey, projection, dateFrom, dateTo], () => {
  plan.value = undefined;
  result.value = undefined;
  error.value = '';
});

async function submit(run: boolean) {
  const key = reportKey.value;
  if (!key || !canQuery.value || busy.value) return;
  const input: AdminTenantReportInput = { projection: projection.value };
  if (!currentOnly.value) input.dateTo = dateTo.value;
  if (dateRange.value) input.dateFrom = dateFrom.value;
  requesting.value = true;
  error.value = '';
  try {
    if (!run) {
      plan.value = await adminApi.inspectTenantReport(props.tenantId, key, input, controller.signal);
      return;
    }
    const fingerprint = JSON.stringify([props.tenantId, key, input]);
    if (runAction?.fingerprint !== fingerprint) {
      runAction = { fingerprint, key: newIdempotencyKey('admin-report') };
    }
    const created = await adminApi.runTenantReport(props.tenantId, key, input, runAction.key);
    if (controller.signal.aborted) return;
    runAction = undefined;
    result.value = { run: created };
    await poll(key, created.id);
  } catch (cause) {
    if (!controller.signal.aborted) error.value = errorMessage(cause);
  } finally {
    requesting.value = false;
  }
}

async function poll(key: ReportKey, runId: string) {
  try {
    error.value = '';
    result.value = await adminApi.tenantReportResult(props.tenantId, key, runId, controller.signal);
    if (activeRun.value && !controller.signal.aborted) {
      nextPoll = setTimeout(() => { void poll(key, runId); }, 2000);
    }
  } catch (cause) {
    if (!controller.signal.aborted) error.value = errorMessage(cause);
  }
}
</script>

<template>
  <section class="grid min-w-0 grid-cols-1 gap-4">
    <h2 class="text-xl font-semibold m-0">{{ catalog ? `รายงานทั้งหมด ${catalog.data.length} รายงาน` : 'รายงาน' }}</h2>
    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
    <div v-if="catalog" class="flex flex-wrap items-end gap-4">
      <div class="grid min-w-0 grow basis-56 gap-2">
        <label for="tenant-report">รายงาน</label>
        <Select input-id="tenant-report" v-model="reportKey" :options="catalog.data" option-label="label" option-value="reportKey" :disabled="busy" fluid />
      </div>
      <div class="grid gap-2">
        <label for="tenant-report-projection">รูปแบบข้อมูล</label>
        <Select input-id="tenant-report-projection" v-model="projection" :options="[{ label: 'สรุปสำหรับ LINE', value: 'SUMMARY' }, { label: 'รายละเอียด', value: 'DETAIL' }]" option-label="label" option-value="value" :disabled="busy" />
      </div>
      <div v-if="dateRange" class="grid gap-2">
        <label for="tenant-report-from">จากวันที่ (เวลาไทย)</label>
        <InputText id="tenant-report-from" v-model="dateFrom" type="date" :disabled="busy" />
      </div>
      <div v-if="!currentOnly" class="grid gap-2">
        <label for="tenant-report-to">{{ dateRange ? 'ถึงวันที่ (เวลาไทย)' : 'ณ วันที่ (เวลาไทย)' }}</label>
        <InputText id="tenant-report-to" v-model="dateTo" type="date" :disabled="busy" />
      </div>
      <Button label="ดู SQL" outlined :disabled="busy || !canQuery" @click="submit(false)" />
      <Button label="รันรายงาน" :disabled="busy || !canQuery" @click="submit(true)" />
    </div>
    <p v-if="catalog" class="text-sm text-muted-color m-0">รันกับร้านนี้ผ่านคิวรายงาน ผลจะแสดงที่นี่โดยไม่มีการส่ง LINE</p>
    <div v-if="plan" class="grid min-w-0 grid-cols-1 gap-3">
      <h3 class="text-base font-semibold m-0">SQL และช่วงข้อมูล {{ plan.period.dateFrom }} ถึง {{ plan.period.dateTo }}</h3>
      <article v-for="step in plan.steps" :key="step.name">
        <h4 class="text-sm font-medium">{{ step.name }}</h4>
        <pre tabindex="0" :aria-label="`SQL ${step.name}`" class="m-0 max-h-80 min-w-0 overflow-auto rounded-border border border-surface p-3"><code>{{ step.sql }}</code></pre>
      </article>
    </div>
    <div v-if="result" class="grid min-w-0 grid-cols-1 gap-3" aria-live="polite">
      <div class="flex gap-3 items-center">
        <strong>{{ statusLabel(result.run.status) }}</strong>
        <span v-if="result.run.safeErrorMessage">{{ result.run.safeErrorMessage }}</span>
        <Button v-if="error && activeRun" label="ตรวจสถานะอีกครั้ง" outlined @click="poll(result.run.reportKey, result.run.id)" />
      </div>
      <template v-if="result.run.status === 'SUCCEEDED'">
        <dl class="flex flex-wrap gap-5 m-0">
          <div v-for="(value, key) in result.run.summary" :key="key"><dt class="text-muted-color">{{ metricLabel(String(key)) }}</dt><dd class="font-semibold m-0">{{ value }}</dd></div>
        </dl>
        <DataTable v-if="result.rows?.length" :value="result.rows" scrollable show-gridlines>
          <template #header>ตัวอย่าง {{ result.rows.length }} จาก {{ result.run.rowCount }} รายการ</template>
          <Column v-for="column in columns" :key="column" :field="column" :header="metricLabel(column)" />
        </DataTable>
        <p v-else-if="result.run.rowCount === 0" class="m-0 text-muted-color">ไม่พบรายการในช่วงที่เลือก</p>
      </template>
    </div>
  </section>
</template>
