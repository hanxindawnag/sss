<template>
  <div class="space-y-6">
    <div class="bg-white rounded-2xl shadow-sm p-5">
      <div class="flex flex-wrap items-center gap-3">
        <input type="date" v-model="fromDate"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <span class="text-gray-400">~</span>
        <input type="date" v-model="toDate"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <button @click="setRange(7)"
          class="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition">最近7天</button>
        <button @click="setRange(30)"
          class="px-3 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition">最近30天</button>
        <button @click="loadAll"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">刷新</button>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div v-for="stat in stats" :key="stat.label"
        class="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
        <div class="text-sm text-gray-500 mb-1">{{ stat.label }}</div>
        <div class="text-3xl font-bold text-gray-900">{{ stat.value }}</div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="bg-white rounded-2xl shadow-sm p-5 lg:col-span-1">
        <h3 class="text-base font-semibold text-gray-900 mb-3">每日学习趋势（分钟）</h3>
        <EChartPanel :option="dailyOption" />
      </div>
      <div class="bg-white rounded-2xl shadow-sm p-5">
        <h3 class="text-base font-semibold text-gray-900 mb-3">科目学习占比</h3>
        <EChartPanel :option="subjectOption" />
      </div>
      <div class="bg-white rounded-2xl shadow-sm p-5">
        <h3 class="text-base font-semibold text-gray-900 mb-3">每周学习热力图</h3>
        <EChartPanel :option="heatmapOption" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import dayjs from "dayjs";
import { message } from "../utils/toast";
import EChartPanel from "../components/EChartPanel.vue";
import { fetchBySubject, fetchDaily, fetchHeatmap, fetchSummary } from "../api/client";

const fromDate = ref(dayjs().subtract(6, "day").format("YYYY-MM-DD"));
const toDate = ref(dayjs().format("YYYY-MM-DD"));
const daily = ref([]);
const bySubject = ref([]);
const heatmap = ref([]);
const summary = ref({ totalMinutes: 0, totalHours: 0, deltaPercentVsPrev: 0, topSubject: null });

const stats = computed(() => [
  { label: "总学习分钟", value: summary.value.totalMinutes },
  { label: "总学习小时", value: Number(summary.value.totalHours).toFixed(1) },
  { label: "较上期变化", value: `${summary.value.deltaPercentVsPrev}%` },
  { label: "TOP科目", value: summary.value.topSubject?.subjectName || "-" },
]);

const params = computed(() => ({ from: fromDate.value, to: toDate.value }));

function setRange(days) {
  fromDate.value = dayjs().subtract(days - 1, "day").format("YYYY-MM-DD");
  toDate.value = dayjs().format("YYYY-MM-DD");
  loadAll();
}

async function loadAll() {
  try {
    const [d, s, h, sum] = await Promise.all([
      fetchDaily(params.value),
      fetchBySubject(params.value),
      fetchHeatmap(params.value),
      fetchSummary(params.value),
    ]);
    daily.value = d.data.items || [];
    bySubject.value = s.data.items || [];
    heatmap.value = h.data.items || [];
    summary.value = sum.data.item || summary.value;
  } catch (error) {
    message.error(error?.response?.data?.error || "加载看板数据失败");
  }
}

const dailyOption = computed(() => ({
  tooltip: { trigger: "axis" },
  xAxis: { type: "category", data: daily.value.map((x) => dayjs(x.day).format("YYYY-MM-DD")) },
  yAxis: { type: "value", name: "分钟" },
  series: [{ type: "line", smooth: true, areaStyle: {}, data: daily.value.map((x) => x.minutes) }],
}));

const subjectOption = computed(() => ({
  tooltip: { trigger: "item" },
  series: [{
    type: "pie",
    radius: ["40%", "72%"],
    data: bySubject.value.map((x) => ({ name: x.subjectName, value: x.minutes })),
  }],
}));

const heatmapOption = computed(() => {
  const WEEKDAY_LABELS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
  const y = [...new Set(heatmap.value.map((x) => dayjs(x.day).format("YYYY-MM-DD")))];
  return {
    tooltip: {},
    xAxis: { type: "category", data: WEEKDAY_LABELS },
    yAxis: { type: "category", data: y },
    visualMap: { min: 0, max: 360, orient: "horizontal", left: "center", bottom: 0 },
    series: [{
      type: "heatmap",
      data: heatmap.value.map((x) => {
        const localDate = dayjs(x.day).format("YYYY-MM-DD");
        const weekday = dayjs(x.day).day();
        const weekdayIdx = weekday === 0 ? 6 : weekday - 1;
        return [WEEKDAY_LABELS[weekdayIdx], localDate, x.minutes];
      }),
    }],
  };
});

onMounted(loadAll);
</script>
