<template>
  <div class="space-y-6">
    <div class="bg-white rounded-2xl shadow-sm p-6">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold text-gray-900">AI 学习趋势预测</h2>
        <div class="flex gap-3">
          <button @click="runTrain" :disabled="training"
            class="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-lg hover:from-indigo-600 hover:to-violet-600 disabled:opacity-50 disabled:cursor-not-allowed transition shadow-lg shadow-indigo-500/25">
            <span v-if="training" class="flex items-center gap-2">
              <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
              训练中...
            </span>
            <span v-else>重新训练模型</span>
          </button>
          <button @click="loadData" :disabled="loading"
            class="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition">
            刷新数据
          </button>
        </div>
      </div>

      <div v-if="statusMessage" :class="['flex items-center gap-2 p-3 rounded-xl mb-4 text-sm', statusClass]">
        <span>{{ statusIcon }}</span>
        {{ statusMessage }}
      </div>

      <div v-if="training" class="flex flex-col items-center justify-center py-16">
        <svg class="animate-spin h-8 w-8 text-indigo-500 mb-4" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <span class="text-sm text-gray-500">LSTM 模型训练中，请稍候...</span>
      </div>
      <template v-else>
        <EChartPanel v-if="chartOption" :option="chartOption" style="height: 380px" />
        <div v-else-if="!loading && !statusMessage" class="text-center py-16 text-gray-400 text-sm">暂无数据</div>
      </template>
    </div>

    <div v-if="metrics" class="bg-white rounded-2xl shadow-sm p-6">
      <h2 class="text-lg font-semibold text-gray-900 mb-4">LSTM 模型指标</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">MAE（平均绝对误差）</div>
          <span :class="['px-2 py-0.5 text-sm font-medium rounded-full', maeClass]">
            {{ metrics.mae.toFixed(1) }} 分钟
          </span>
        </div>
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">数据覆盖</div>
          <span :class="['px-2 py-0.5 text-sm font-medium rounded-full', dailySequence.length >= 8 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700']">
            {{ dailySequence.length }} 天
          </span>
        </div>
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">未来3天预测均值</div>
          <div class="text-sm font-medium text-gray-900">{{ metrics.avgPredict.toFixed(0) }} 分钟 / 天</div>
        </div>
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">第1天预测</div>
          <div class="text-sm font-medium text-gray-900">{{ predictions[0]?.toFixed(0) || '-' }} 分钟</div>
        </div>
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">第2天预测</div>
          <div class="text-sm font-medium text-gray-900">{{ predictions[1]?.toFixed(0) || '-' }} 分钟</div>
        </div>
        <div class="bg-gray-50 rounded-xl px-4 py-3">
          <div class="text-xs text-gray-500 mb-1">第3天预测</div>
          <div class="text-sm font-medium text-gray-900">{{ predictions[2]?.toFixed(0) || '-' }} 分钟</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import dayjs from "dayjs"
import { computed, onMounted, ref } from "vue"
import { fetchDailySequence, checkPredictionCache, savePrediction } from "../api/client"
import EChartPanel from "../components/EChartPanel.vue"
import { clearModelCache } from "../utils/lstm-model"
import { runLSTM } from "../utils/predict-engine"

const PREDICT_DAYS = 3

const dailySequence = ref([])
const loading = ref(false)
const training = ref(false)
const statusMessage = ref("")
const statusType = ref("info")
const metrics = ref(null)
const predictions = ref([])
const predDates = ref([])

const statusClass = computed(() => {
  if (statusType.value === "success") return "bg-green-50 text-green-700 border border-green-200"
  if (statusType.value === "warning") return "bg-amber-50 text-amber-700 border border-amber-200"
  if (statusType.value === "error") return "bg-red-50 text-red-700 border border-red-200"
  return "bg-blue-50 text-blue-700 border border-blue-200"
})

const statusIcon = computed(() => {
  if (statusType.value === "success") return "✓"
  if (statusType.value === "warning") return "⚠"
  if (statusType.value === "error") return "✗"
  return "i"
})

const maeClass = computed(() => {
  if (!metrics.value) return ""
  const m = metrics.value.mae
  if (m < 25) return "bg-green-100 text-green-700"
  if (m < 40) return "bg-amber-100 text-amber-700"
  return "bg-red-100 text-red-700"
})

function dataFingerprint() {
  if (!dailySequence.value.length) return ""
  const total = dailySequence.value.reduce((s, d) => s + d.minutes, 0)
  const first = dailySequence.value[0]
  const last = dailySequence.value[dailySequence.value.length - 1]
  return `${dailySequence.value.length}|${first.day}|${first.minutes}|${last.day}|${last.minutes}|${total}`
}

function applyCachedResult(cache) {
  predictions.value = cache.predictions || []
  predDates.value = cache.predDates || []
  const avgPredict = predictions.value.length > 0
    ? predictions.value.reduce((a, b) => a + b, 0) / predictions.value.length
    : 0
  metrics.value = { mae: cache.mae ?? 0, avgPredict }
}

async function tryLoadBackendCache() {
  const fp = dataFingerprint()
  if (!fp) return false
  try {
    const { data } = await checkPredictionCache(fp)
    if (data.ok && data.cached) {
      applyCachedResult(data)
      statusMessage.value = "数据未变化，已加载上次预测结果"
      statusType.value = "info"
      return true
    }
  } catch {}
  return false
}

const chartOption = computed(() => {
  if (!dailySequence.value.length) return null

  const actualDates = dailySequence.value.map((d) => d.day)
  const actualValues = dailySequence.value.map((d) => d.minutes)

  const allDates = [...actualDates]
  const actualData = [...actualValues]
  const predictData = new Array(actualDates.length).fill(null)

  if (predictions.value.length > 0 && predDates.value.length > 0) {
    for (const d of predDates.value) {
      allDates.push(d)
      actualData.push(null)
      predictData.push(null)
    }
    const lastActualValue = actualValues[actualValues.length - 1]
    predictData[actualDates.length - 1] = lastActualValue
    for (let i = 0; i < predictions.value.length; i++) {
      predictData[actualDates.length + i] = predictions.value[i]
    }
  }

  const series = [
    {
      name: "实际学习时长",
      type: "line",
      data: actualData,
      smooth: true,
      connectNulls: false,
      lineStyle: { color: "#6366f1", width: 2 },
      itemStyle: { color: "#6366f1" },
      symbol: "circle",
      symbolSize: 4,
      areaStyle: {
        color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: "rgba(99,102,241,0.15)" }, { offset: 1, color: "rgba(99,102,241,0.02)" }] },
      },
    },
  ]

  if (predictions.value.length > 0) {
    series.push({
      name: "LSTM 预测值",
      type: "line",
      data: predictData,
      smooth: true,
      connectNulls: false,
      lineStyle: { color: "#f59e0b", width: 2.5, type: "dashed" },
      itemStyle: { color: "#f59e0b" },
      symbol: "diamond",
      symbolSize: 8,
      areaStyle: {
        color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: "rgba(245,158,11,0.2)" }, { offset: 1, color: "rgba(245,158,11,0.02)" }] },
      },
    })
  }

  return {
    tooltip: {
      trigger: "axis",
      formatter(params) {
        let html = ""
        params.forEach((p) => {
          if (p.value != null) {
            html += `${p.marker} ${p.seriesName}: ${Math.round(p.value)} 分钟<br/>`
          }
        })
        return html || params[0]?.axisValue || ""
      },
    },
    legend: { data: ["实际学习时长", "LSTM 预测值"], bottom: 0 },
    grid: { left: "3%", right: "4%", top: "8%", bottom: "14%", containLabel: true },
    xAxis: {
      type: "category",
      data: allDates,
      axisLabel: { rotate: 30, formatter: (v) => dayjs(v).format("MM/DD") },
    },
    yAxis: {
      type: "value",
      name: "分钟",
      axisLabel: { formatter: (v) => `${v}` },
    },
    series,
  }
})

async function loadData() {
  loading.value = true
  statusMessage.value = ""
  try {
    const { data } = await fetchDailySequence()
    if (data.ok) {
      const items = (data.items || []).filter((d) => d.minutes > 0)
      dailySequence.value = items
      if (dailySequence.value.length === 0) {
        statusMessage.value = "暂无学习数据，请先记录学习"
        statusType.value = "warning"
        metrics.value = null
        predictions.value = []
      } else {
        statusMessage.value = `已加载 ${dailySequence.value.length} 天有效数据，点击「重新训练模型」开始预测`
        statusType.value = "info"
      }
    }
  } catch {
    statusMessage.value = "获取数据失败，请检查后端服务"
    statusType.value = "error"
  } finally {
    loading.value = false
  }
}

async function runTrain() {
  if (dailySequence.value.length < 2) {
    statusMessage.value = "至少需要2天数据才能预测"
    statusType.value = "warning"
    return
  }

  const currentFp = dataFingerprint()

  try {
    const { data } = await checkPredictionCache(currentFp)
    if (data.ok && data.cached) {
      applyCachedResult(data)
      statusMessage.value = "数据未发生变化，已使用上次预测结果"
      statusType.value = "info"
      return
    }
  } catch {}

  training.value = true
  statusMessage.value = ""
  metrics.value = null
  predictions.value = []
  predDates.value = []

  await clearModelCache()

  try {
    const result = await runLSTM(dailySequence.value, PREDICT_DAYS)
    if (result.ready && result.predictions.length > 0) {
      predictions.value = result.predictions
      const lastDay = dayjs(dailySequence.value[dailySequence.value.length - 1].day)
      const dates = []
      for (let i = 1; i <= PREDICT_DAYS; i++) {
        dates.push(lastDay.add(i, "day").format("YYYY-MM-DD"))
      }
      predDates.value = dates
      const avgPredict = result.predictions.reduce((a, b) => a + b, 0) / result.predictions.length
      metrics.value = { mae: result.mae ?? 0, avgPredict }
      statusMessage.value = "LSTM 模型预测完成"
      statusType.value = "success"

      savePrediction({
        fingerprint: currentFp,
        predictions: result.predictions,
        predDates: dates,
        mae: result.mae,
        dataSnapshot: dailySequence.value,
      }).catch((e) => console.warn("[Predict] save to backend failed:", e))
    } else {
      statusMessage.value = result.error || "预测失败"
      statusType.value = "warning"
    }
  } catch (err) {
    console.error("[Predict] error:", err)
    statusMessage.value = "预测失败，请稍后重试"
    statusType.value = "error"
  } finally {
    training.value = false
  }
}

onMounted(async () => {
  await loadData()
  if (dailySequence.value.length > 0) {
    await tryLoadBackendCache()
  }
})
</script>
