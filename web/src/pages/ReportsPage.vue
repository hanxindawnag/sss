<template>
  <div class="space-y-6">
    <!-- 课程完成进度 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">课程完成进度</h2>
      <EChartPanel v-if="progressOption" :option="progressOption" style="height: 320px" />
      <div v-else class="text-center py-12 text-gray-400">暂无课程数据</div>
    </div>

    <!-- 周报 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">周报</h2>
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <select v-model="weekStartStr"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
          <option v-for="d in mondayOptions" :key="d" :value="d">{{ d }} (周一)</option>
        </select>
        <button @click="loadWeekly"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          生成
        </button>
      </div>
      <template v-if="weekly">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">周期</div>
            <div class="text-sm font-medium text-gray-900">{{ weekly.weekStart }} ~ {{ weekly.weekEnd }}</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">总时长</div>
            <div class="text-sm font-medium text-gray-900">{{ weekly.totalHours }} 小时</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">较上周</div>
            <div class="text-sm font-medium text-gray-900">{{ weekly.deltaPercentVsPrevWeek }}%</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">TOP科目</div>
            <div class="text-sm font-medium text-gray-900">{{ weekly.topSubject?.subjectName || '-' }}</div>
          </div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <div>
            <h3 class="text-sm font-medium text-gray-700 mb-2">每日学习时长</h3>
            <EChartPanel v-if="weeklyDailyOption" :option="weeklyDailyOption" style="height: 260px" />
            <div v-else class="text-center py-8 text-gray-400 text-sm">暂无数据</div>
          </div>
          <div>
            <h3 class="text-sm font-medium text-gray-700 mb-2">科目占比</h3>
            <EChartPanel v-if="weeklySubjectOption" :option="weeklySubjectOption" style="height: 260px" />
            <div v-else class="text-center py-8 text-gray-400 text-sm">暂无数据</div>
          </div>
        </div>
        <p v-if="weeklyText" class="text-sm text-gray-600 leading-relaxed">{{ weeklyText }}</p>
      </template>
    </div>

    <!-- 月报 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">月报</h2>
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <input type="month" v-model="monthStr"
          class="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
        <button @click="loadMonthly"
          class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 transition shadow-lg shadow-indigo-500/25">
          生成
        </button>
      </div>
      <template v-if="monthly">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">月份</div>
            <div class="text-sm font-medium text-gray-900">{{ monthly.month }}</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">总时长</div>
            <div class="text-sm font-medium text-gray-900">{{ monthly.totalHours }} 小时</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">较上月</div>
            <div class="text-sm font-medium text-gray-900">{{ monthly.deltaPercentVsPrevMonth }}%</div>
          </div>
          <div class="bg-gray-50 rounded-xl px-4 py-3">
            <div class="text-xs text-gray-500">TOP科目</div>
            <div class="text-sm font-medium text-gray-900">{{ monthly.topSubject?.subjectName || '-' }}</div>
          </div>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
          <div>
            <h3 class="text-sm font-medium text-gray-700 mb-2">每日学习趋势</h3>
            <EChartPanel v-if="monthlyDailyOption" :option="monthlyDailyOption" style="height: 280px" />
            <div v-else class="text-center py-8 text-gray-400 text-sm">暂无数据</div>
          </div>
          <div>
            <h3 class="text-sm font-medium text-gray-700 mb-2">科目占比</h3>
            <EChartPanel v-if="monthlySubjectOption" :option="monthlySubjectOption" style="height: 280px" />
            <div v-else class="text-center py-8 text-gray-400 text-sm">暂无数据</div>
          </div>
        </div>
        <p v-if="monthlyText" class="text-sm text-gray-600 leading-relaxed">{{ monthlyText }}</p>
      </template>
    </div>

    <!-- 规则提醒 -->
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">规则提醒</h2>
      <div class="space-y-3">
        <div v-for="(item, idx) in reminders" :key="idx"
          :class="['flex items-start gap-3 p-4 rounded-xl border', alertClass(item.level)]">
          <span class="text-lg mt-0.5">{{ alertIcon(item.level) }}</span>
          <div>
            <div class="text-sm font-semibold">{{ item.title }}</div>
            <div class="text-sm mt-1 opacity-80">{{ item.message }}</div>
          </div>
        </div>
        <div v-if="reminders.length === 0" class="text-center py-8 text-gray-400 text-sm">暂无提醒</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import dayjs from "dayjs";
import { computed, onMounted, ref } from "vue";
import { fetchDaily, fetchBySubject, fetchMonthlyReport, fetchReminders, fetchSubjectProgress, fetchWeeklyReport } from "../api/client";
import EChartPanel from "../components/EChartPanel.vue";

function getRecentMondays(count = 16) {
  const mondays = [];
  let d = dayjs().startOf("week").add(1, "day");
  if (d.isAfter(dayjs())) d = d.subtract(7, "day");
  for (let i = 0; i < count; i++) {
    mondays.push(d.subtract(i * 7, "day").format("YYYY-MM-DD"));
  }
  return mondays;
}
const mondayOptions = getRecentMondays();
const weekStartStr = ref(mondayOptions[0]);
const monthStr = ref(dayjs().format("YYYY-MM"));
const weekly = ref(null);
const weeklyText = ref("");
const monthly = ref(null);
const monthlyText = ref("");
const reminders = ref([]);
const progressItems = ref([]);

const weeklyDaily = ref([]);
const weeklyBySubject = ref([]);
const monthlyDaily = ref([]);
const monthlyBySubject = ref([]);

const WEEKDAY_LABELS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

// 周报 - 每日柱状图
const weeklyDailyOption = computed(() => {
  if (!weeklyDaily.value.length) return null;
  const data = WEEKDAY_LABELS.map((label, i) => {
    const found = weeklyDaily.value.find((d) => {
      const wd = dayjs(d.day).day();
      return (wd === 0 ? 6 : wd - 1) === i;
    });
    return { label, minutes: found ? Number(found.minutes) : 0 };
  });
  return {
    tooltip: { trigger: "axis", formatter: (p) => `${p[0].name}: ${p[0].value} 分钟` },
    grid: { left: "8%", right: "4%", top: "8%", bottom: "12%" },
    xAxis: { type: "category", data: data.map((d) => d.label) },
    yAxis: { type: "value", name: "分钟" },
    series: [{
      type: "bar",
      data: data.map((d) => d.minutes),
      itemStyle: { color: "#6366f1", borderRadius: [6, 6, 0, 0] },
      barWidth: "50%",
    }],
  };
});

// 周报 - 科目饼图
const weeklySubjectOption = computed(() => {
  if (!weeklyBySubject.value.length) return null;
  return {
    tooltip: { trigger: "item", formatter: "{b}: {c} 分钟 ({d}%)" },
    series: [{
      type: "pie",
      radius: ["40%", "70%"],
      data: weeklyBySubject.value.map((x) => ({ name: x.subjectName, value: x.minutes })),
      label: { formatter: "{b}\n{d}%" },
    }],
  };
});

// 月报 - 每日趋势折线图
const monthlyDailyOption = computed(() => {
  if (!monthlyDaily.value.length) return null;
  return {
    tooltip: { trigger: "axis", formatter: (p) => `${p[0].axisValue}: ${p[0].value} 分钟` },
    grid: { left: "8%", right: "4%", top: "8%", bottom: "12%" },
    xAxis: {
      type: "category",
      data: monthlyDaily.value.map((d) => dayjs(d.day).format("MM/DD")),
      axisLabel: { rotate: 45 },
    },
    yAxis: { type: "value", name: "分钟" },
    series: [{
      type: "line",
      smooth: true,
      data: monthlyDaily.value.map((d) => d.minutes),
      lineStyle: { color: "#6366f1", width: 2 },
      itemStyle: { color: "#6366f1" },
      areaStyle: {
        color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: "rgba(99,102,241,0.2)" },
            { offset: 1, color: "rgba(99,102,241,0.02)" },
          ],
        },
      },
    }],
  };
});

// 月报 - 科目饼图
const monthlySubjectOption = computed(() => {
  if (!monthlyBySubject.value.length) return null;
  return {
    tooltip: { trigger: "item", formatter: "{b}: {c} 分钟 ({d}%)" },
    series: [{
      type: "pie",
      radius: ["40%", "70%"],
      data: monthlyBySubject.value.map((x) => ({ name: x.subjectName, value: x.minutes })),
      label: { formatter: "{b}\n{d}%" },
    }],
  };
});

const progressOption = computed(() => {
  const items = progressItems.value.filter((s) => s.targetMinutes > 0);
  if (!items.length) return null;

  const names = items.map((s) => s.subjectName);
  const doneHours = items.map((s) => Number((s.totalMinutes / 60).toFixed(1)));
  const remainHours = items.map((s) => Number((s.remainingMinutes / 60).toFixed(1)));
  const percents = items.map((s) => s.completionPercent);

  return {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter(params) {
        const idx = params[0].dataIndex;
        const item = items[idx];
        return `${item.subjectName}<br/>完成：${doneHours[idx]}h (${percents[idx]}%)<br/>剩余：${remainHours[idx]}h<br/>目标：${Number((item.targetMinutes / 60).toFixed(1))}h`;
      },
    },
    legend: { data: ["已学时长", "剩余时长"] },
    grid: { left: "3%", right: "8%", bottom: "3%", containLabel: true },
    xAxis: { type: "value", axisLabel: { formatter: (v) => `${v}h` } },
    yAxis: { type: "category", data: names },
    series: [
      {
        name: "已学时长",
        type: "bar",
        stack: "total",
        data: doneHours,
        itemStyle: { color: "#6366f1" },
        label: { show: true, position: "inside", formatter: (p) => (p.value > 0 ? `${percents[p.dataIndex]}%` : "") },
      },
      {
        name: "剩余时长",
        type: "bar",
        stack: "total",
        data: remainHours,
        itemStyle: { color: "#f0f0f0", borderColor: "#d9d9d9", borderWidth: 1 },
      },
    ],
  };
});

function alertClass(level) {
  if (level === "danger") return "bg-red-50 border-red-200 text-red-800";
  if (level === "warning") return "bg-amber-50 border-amber-200 text-amber-800";
  if (level === "success") return "bg-green-50 border-green-200 text-green-800";
  return "bg-blue-50 border-blue-200 text-blue-800";
}

function alertIcon(level) {
  if (level === "danger") return "!";
  if (level === "warning") return "⚠";
  if (level === "success") return "✓";
  return "i";
}

async function loadWeekly() {
  const weekEnd = dayjs(weekStartStr.value).add(6, "day").format("YYYY-MM-DD");
  const params = { from: weekStartStr.value, to: weekEnd };

  const [reportRes, dailyRes, subjectRes] = await Promise.all([
    fetchWeeklyReport({ weekStart: weekStartStr.value }),
    fetchDaily(params),
    fetchBySubject(params),
  ]);

  if (reportRes.data.item) {
    reportRes.data.item.weekStart = weekStartStr.value;
    reportRes.data.item.weekEnd = weekEnd;
  }
  weekly.value = reportRes.data.item || null;
  weeklyText.value = reportRes.data.text || reportRes.data.item?.summaryText || "";
  weeklyDaily.value = dailyRes.data.items || [];
  weeklyBySubject.value = subjectRes.data.items || [];
}

async function loadMonthly() {
  const [y, m] = monthStr.value.split("-").map(Number);
  const from = dayjs(`${y}-${String(m).padStart(2, "0")}-01`).format("YYYY-MM-DD");
  const to = dayjs(from).endOf("month").format("YYYY-MM-DD");
  const params = { from, to };

  const [reportRes, dailyRes, subjectRes] = await Promise.all([
    fetchMonthlyReport({ month: monthStr.value }),
    fetchDaily(params),
    fetchBySubject(params),
  ]);

  monthly.value = reportRes.data.item || null;
  monthlyText.value = reportRes.data.text || reportRes.data.item?.summaryText || "";
  monthlyDaily.value = dailyRes.data.items || [];
  monthlyBySubject.value = subjectRes.data.items || [];
}

async function loadReminders() {
  const res = await fetchReminders();
  reminders.value = res.data.items || [];
}

async function loadProgress() {
  const res = await fetchSubjectProgress();
  progressItems.value = res.data.items || [];
}

onMounted(async () => {
  await Promise.all([loadWeekly(), loadMonthly(), loadReminders(), loadProgress()]);
});
</script>
