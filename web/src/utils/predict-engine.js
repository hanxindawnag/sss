import {
  createModel, trainModel, predict as lstmPredict,
  isWeekendStr, normalize, computeMAE,
} from "./lstm-model"

export function augmentData(rawSequence, windowSize = 7, predictDays = 3) {
  const values = rawSequence.map((item) => item.minutes)
  const dates = rawSequence.map((item) => item.day)
  const { normalized: normMinutes, min, max } = normalize(values)
  const weekendFlags = dates.map((d) => isWeekendStr(d))

  const x = []
  const y = []

  for (let i = 0; i <= normMinutes.length - windowSize - predictDays; i++) {
    const xWindow = normMinutes.slice(i, i + windowSize)
    const xWeekend = weekendFlags.slice(i, i + windowSize)
    x.push(xWindow.map((m, j) => [m, xWeekend[j]]))
    y.push(normMinutes.slice(i + windowSize, i + windowSize + predictDays))
  }

  if (windowSize >= 4) {
    for (let i = 0; i <= normMinutes.length - windowSize - predictDays; i++) {
      const xWindow = normMinutes.slice(i, i + windowSize)
      const xWeekend = weekendFlags.slice(i, i + windowSize)
      const xAug = xWindow.map((m, j) => [m + (Math.random() - 0.5) * 0.03, xWeekend[j]])
      x.push(xAug)
      y.push(normMinutes.slice(i + windowSize, i + windowSize + predictDays))
    }
  }

  return { x, y, min, max }
}

export async function lstmTrainAndEvaluate(sequence, windowSize = 7, predictDays = 3) {
  const { x, y, min, max } = augmentData(sequence, windowSize, predictDays)
  if (x.length < 3) {
    return { mae: null, error: "训练样本不足" }
  }

  const model = await createModel(windowSize, predictDays)
  await trainModel(model, x, y, 80, Math.min(16, x.length))

  const lastIdx = sequence.length - windowSize
  const lastRawWindow = sequence.slice(lastIdx, lastIdx + windowSize)
  const lastNorm = lastRawWindow.map((d) => [
    (d.minutes - min) / (max - min || 1),
    isWeekendStr(d.day),
  ])
  const predValues = await lstmPredict(model, lastNorm, min, max)

  const mae = await computeMAE(model, x, y, min, max)

  model.dispose()
  return { mae, predictions: predValues.map((v) => Math.round(v)), min, max }
}

const WINDOW_MAP = [
  { minDays: 30, window: 7 },
  { minDays: 20, window: 5 },
  { minDays: 12, window: 4 },
  { minDays: 8, window: 3 },
  { minDays: 5, window: 2 },
  { minDays: 1, window: 1 },
]

export function getAdaptiveWindow(totalDays) {
  for (const entry of WINDOW_MAP) {
    if (totalDays >= entry.minDays) return entry.window
  }
  return 1
}

export async function runLSTM(sequence, predictDays = 3) {
  const totalDays = sequence.length
  const windowSize = getAdaptiveWindow(totalDays)

  if (totalDays < 5) {
    return { mae: null, predictions: [], ready: false, error: "数据不足（需要≥5天）" }
  }

  try {
    const result = await lstmTrainAndEvaluate(sequence, windowSize, predictDays)
    return {
      mae: result.mae,
      predictions: result.predictions || [],
      ready: true,
      error: result.error || null,
      windowSize,
    }
  } catch (err) {
    console.error("[LSTM] failed:", err)
    return { mae: null, predictions: [], ready: false, error: err.message || String(err) }
  }
}
