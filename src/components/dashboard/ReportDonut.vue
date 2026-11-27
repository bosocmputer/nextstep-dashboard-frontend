<script setup lang="ts">
import { computed } from 'vue';
import type { DashboardVisualization, ReportKey } from '@/api';
import { useLayout } from '@/layout/composables/layout';
import { formatDashboardValue } from '@/utils/dashboard';
import { buildReportDonut, chartColors, darkChartColors } from '@/utils/reportDonut';

const props = defineProps<{ reportKey: ReportKey; visualizations: DashboardVisualization[] }>();
const { isDarkTheme } = useLayout();
const colors = computed(() => isDarkTheme.value ? darkChartColors : chartColors);
const model = computed(() => buildReportDonut(props.reportKey, props.visualizations));
const percent = new Intl.NumberFormat('th-TH', { style: 'percent', maximumFractionDigits: 1 });
const chartOptions = { responsive: true, maintainAspectRatio: false, animation: false, cutout: '65%', plugins: { legend: { display: false }, tooltip: { enabled: false } } } as const;
const data = computed(() => ({
  labels: model.value?.slices.map((slice) => slice.label) ?? [],
  datasets: [{
    data: model.value?.slices.map((slice) => slice.value) ?? [],
    backgroundColor: colors.value,
    borderColor: 'transparent',
    borderWidth: 2
  }]
}));
</script>

<template>
  <article class="card report-donut">
    <h2 class="text-lg mt-0 mb-2">{{ model?.title ?? 'สัดส่วนข้อมูล' }}</h2>
    <template v-if="model?.slices.length">
      <p class="text-sm text-muted-color mt-0">{{ model.note }}</p>
      <div class="donut-content">
        <Chart type="doughnut" class="donut-canvas" :data="data" :options="chartOptions" aria-hidden="true" />
        <ul class="donut-legend">
          <li v-for="(slice, index) in model.slices" :key="index">
            <span class="donut-color" :style="{ backgroundColor: colors[index % colors.length] }" aria-hidden="true" />
            <span>{{ slice.label }}</span>
            <span class="donut-value">{{ formatDashboardValue(String(slice.value), model.unit) }} · {{ percent.format(slice.share) }}</span>
          </li>
        </ul>
      </div>
    </template>
    <p v-else class="text-muted-color mb-0">ข้อมูลช่วงนี้ไม่เพียงพอสำหรับแสดงสัดส่วน</p>
  </article>
</template>

<style scoped>
.report-donut { min-width: 0; }
.donut-content { display: grid; gap: 1rem; align-items: center; }
.donut-canvas { position: relative; width: min(100%, 15rem); height: 13rem; justify-self: center; }
.donut-legend { display: grid; gap: .55rem; list-style: none; margin: 0; padding: 0; }
.donut-legend li { display: grid; grid-template-columns: .75rem minmax(0, 1fr) auto; gap: .5rem; align-items: baseline; overflow-wrap: anywhere; font-size: .875rem; }
.donut-color { display: inline-block; height: .75rem; border-radius: .15rem; }
.donut-value { font-variant-numeric: tabular-nums; }
@media (min-width: 768px) and (max-width: 1535px) {
  .donut-content { grid-template-columns: minmax(0, 15rem) minmax(0, 1fr); }
}
</style>
