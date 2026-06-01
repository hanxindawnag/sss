let tf = null

async function ensureTf() {
  if (!tf) {
    tf = await import("@tensorflow/tfjs")
  }
  return tf
}

export function isWeekendStr(dateStr) {
  const d = new Date(dateStr + "T00:00:00")
  const day = d.getDay()
  return day === 0 || day === 6 ? 1 : 0
}

export function normalize(data) {
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const normalized = data.map((v) => (v - min) / range)
  return { normalized, min, max }
}

export function denormalize(data, min, max) {
  const range = max - min || 1
  return data.map((v) => v * range + min)
}

export function prepareData(rawSequence, windowSize = 7, predictDays = 3) {
  const values = rawSequence.map((item) => item.minutes)
  const dates = rawSequence.map((item) => item.day)
  const weekendFlags = dates.map((d) => isWeekendStr(d))

  const { normalized: normMinutes, min, max } = normalize(values)

  const features = normMinutes.map((m, i) => [m, weekendFlags[i]])

  const x = []
  const y = []
  for (let i = 0; i <= features.length - windowSize - predictDays; i++) {
    x.push(features.slice(i, i + windowSize))
    y.push(normMinutes.slice(i + windowSize, i + windowSize + predictDays))
  }

  return { x, y, min, max }
}

export function getDataFingerprint(rawSequence) {
  const n = rawSequence.length
  const first = rawSequence[0]?.day || ""
  const last = rawSequence[n - 1]?.day || ""
  const total = rawSequence.reduce((s, d) => s + d.minutes, 0)
  return `lstm_v3_${n}_${first}_${last}_${total}`
}

const CACHE_DB = "indexeddb://lstm-predict-model"

export async function loadModelFromCache(fingerprint) {
  try {
    const t = await ensureTf()
    const stored = localStorage.getItem("lstm_fingerprint")
    if (stored !== fingerprint) return null
    const models = await t.io.listModels()
    if (!models || !models[CACHE_DB]) return null
    return await t.loadLayersModel(CACHE_DB)
  } catch {
    return null
  }
}

export async function saveModelToCache(model, fingerprint) {
  try {
    await model.save(CACHE_DB)
    localStorage.setItem("lstm_fingerprint", fingerprint)
  } catch (e) {
    console.warn("[LSTM] cache save failed:", e.message)
  }
}

export async function clearModelCache() {
  try {
    const t = await ensureTf()
    localStorage.removeItem("lstm_fingerprint")
    const models = await t.io.listModels()
    if (models && models[CACHE_DB]) {
      await t.io.removeModel(CACHE_DB)
    }
  } catch {
    localStorage.removeItem("lstm_fingerprint")
  }
}

export async function createModel(windowSize = 7, predictDays = 3) {
  const t = await ensureTf()
  const model = t.sequential()
  model.add(t.layers.lstm({ units: 24, returnSequences: true, inputShape: [windowSize, 2] }))
  model.add(t.layers.dropout({ rate: 0.2 }))
  model.add(t.layers.lstm({ units: 12, returnSequences: false }))
  model.add(t.layers.dense({ units: predictDays }))
  model.compile({ optimizer: "adam", loss: "meanSquaredError" })
  return model
}

export async function trainModel(model, xTrain, yTrain, epochs = 50, batchSize = 16) {
  const t = await ensureTf()
  const xTensor = t.tensor3d(xTrain)
  const yTensor = t.tensor2d(yTrain)

  const history = await model.fit(xTensor, yTensor, {
    epochs,
    batchSize: Math.min(batchSize, xTrain.length),
    shuffle: true,
    callbacks: {
      onEpochEnd: (epoch, logs) => {
        if ((epoch + 1) % 10 === 0) {
          console.log(`[LSTM] epoch ${epoch + 1}/${epochs}, loss: ${logs.loss.toFixed(6)}`)
        }
      },
    },
  })

  xTensor.dispose()
  yTensor.dispose()

  const losses = history.history.loss
  return { loss: losses[losses.length - 1], history: losses }
}

export async function predict(model, lastWindow, min, max) {
  const t = await ensureTf()
  const input = t.tensor3d([lastWindow])
  const output = model.predict(input)
  const values = Array.from(await output.data())
  input.dispose()
  output.dispose()
  return denormalize(values, min, max)
}

export async function computeMAE(model, xData, yData, min, max) {
  const t = await ensureTf()
  const batchSize = 8
  let totalAbsError = 0
  let count = 0

  for (let i = 0; i < xData.length; i += batchSize) {
    const batchX = xData.slice(i, i + batchSize)
    const batchY = yData.slice(i, i + batchSize)
    const xTensor = t.tensor3d(batchX)
    const yTensor = t.tensor2d(batchY)
    const predTensor = model.predict(xTensor)
    const predArr = Array.from(await predTensor.data())
    const trueArr = Array.from(await yTensor.data())
    for (let j = 0; j < trueArr.length; j++) {
      const trueDenorm = (trueArr[j] * (max - min || 1)) + min
      const predDenorm = (predArr[j] * (max - min || 1)) + min
      totalAbsError += Math.abs(trueDenorm - predDenorm)
      count++
    }
    xTensor.dispose()
    yTensor.dispose()
    predTensor.dispose()
  }

  return count > 0 ? totalAbsError / count : 0
}
