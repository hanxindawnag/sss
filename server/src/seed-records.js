import { pool } from "./db.js"

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function fmtDate(d) {
  return d.toISOString().slice(0, 10)
}

function fmtDateTime(d) {
  return d.toISOString().slice(0, 19).replace("T", " ")
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

async function calcStreakDays(conn, subjectId, targetDate) {
  const targetDateStr = fmtDate(targetDate)
  const [rows] = await conn.query(
    `SELECT DISTINCT DATE(start_time) AS day
     FROM study_sessions
     WHERE subject_id = ? AND DATE(start_time) < ?
     ORDER BY day DESC`,
    [subjectId, targetDateStr]
  )
  let streak = 0
  const checkDate = new Date(targetDate)
  checkDate.setDate(checkDate.getDate() - 1)
  for (const row of rows) {
    const rowDate = row.day instanceof Date ? fmtDate(row.day) : String(row.day)
    if (rowDate === fmtDate(checkDate)) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else {
      break
    }
  }
  return streak
}

async function calcWeightedMinutes(conn, subjectId, rawMinutes, sessionDate) {
  const streakDays = await calcStreakDays(conn, subjectId, sessionDate)
  const totalStreak = streakDays + 1
  let bonusMultiplier = 1.0
  if (totalStreak >= 7) bonusMultiplier = 1.2
  else if (totalStreak >= 3) bonusMultiplier = 1.1
  return Math.round(rawMinutes * bonusMultiplier)
}

function distribute(totalMinutes, numSubjects) {
  const parts = []
  let remaining = totalMinutes
  const weights = Array.from({ length: numSubjects }, () => Math.random())
  const totalWeight = weights.reduce((s, w) => s + w, 0)
  for (let i = 0; i < numSubjects - 1; i++) {
    const share = Math.round((weights[i] / totalWeight) * totalMinutes)
    parts.push(Math.max(20, share))
    remaining -= parts[parts.length - 1]
  }
  parts.push(Math.max(20, remaining))
  return parts
}

async function main() {
  const [subjects] = await pool.query(
    "SELECT id, name FROM subjects ORDER BY id"
  )
  if (!subjects.length) {
    console.error("没有科目，请先创建")
    process.exit(1)
  }
  const subjectIds = subjects.map((s) => s.id)
  console.log(`科目(${subjectIds.length}): ${subjects.map((s) => s.name).join(", ")}`)

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    await conn.query(
      "DELETE FROM study_sessions WHERE start_time >= ? AND start_time <= ?",
      ["2026-03-01 00:00:00", "2026-04-30 23:59:59"]
    )
    console.log("已清除3-4月旧记录")

    let totalInserted = 0
    let totalMinutesAll = 0

    for (let day = 1; day <= 31; day++) {
      const d = new Date(2026, 2, day) // March
      const dailyTotal = randInt(360, 600)
      const numSubjects = randInt(1, Math.min(3, subjectIds.length))
      const chosenIds = []
      for (let i = 0; i < numSubjects; i++) {
        const pickId = pick(subjectIds)
        if (!chosenIds.includes(pickId)) chosenIds.push(pickId)
      }
      const parts = distribute(dailyTotal, chosenIds.length)

      for (let s = 0; s < chosenIds.length; s++) {
        const rawMinutes = parts[s]
        const hour = randInt(8, 20)
        const startTime = new Date(2026, 2, day, hour, randInt(0, 30), 0)
        const endTime = new Date(startTime.getTime() + rawMinutes * 60000)
        const weightedMinutes = await calcWeightedMinutes(conn, chosenIds[s], rawMinutes, startTime)

        await conn.query(
          `INSERT INTO study_sessions
           (subject_id, start_time, end_time, duration_minutes, weighted_duration_minutes, is_weighted, source, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            chosenIds[s],
            fmtDateTime(startTime),
            fmtDateTime(endTime),
            rawMinutes,
            weightedMinutes,
            1,
            "manual",
            `${fmtDate(startTime)} ${subjects.find((sub) => sub.id === chosenIds[s])?.name || ""}学习`,
          ]
        )
        totalInserted++
        totalMinutesAll += rawMinutes
      }
    }

    for (let day = 1; day <= 30; day++) {
      const d = new Date(2026, 3, day) // April
      const dailyTotal = randInt(360, 600)
      const numSubjects = randInt(1, Math.min(3, subjectIds.length))
      const chosenIds = []
      for (let i = 0; i < numSubjects; i++) {
        const pickId = pick(subjectIds)
        if (!chosenIds.includes(pickId)) chosenIds.push(pickId)
      }
      const parts = distribute(dailyTotal, chosenIds.length)

      for (let s = 0; s < chosenIds.length; s++) {
        const rawMinutes = parts[s]
        const hour = randInt(8, 20)
        const startTime = new Date(2026, 3, day, hour, randInt(0, 30), 0)
        const endTime = new Date(startTime.getTime() + rawMinutes * 60000)
        const weightedMinutes = await calcWeightedMinutes(conn, chosenIds[s], rawMinutes, startTime)

        await conn.query(
          `INSERT INTO study_sessions
           (subject_id, start_time, end_time, duration_minutes, weighted_duration_minutes, is_weighted, source, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            chosenIds[s],
            fmtDateTime(startTime),
            fmtDateTime(endTime),
            rawMinutes,
            weightedMinutes,
            1,
            "manual",
            `${fmtDate(startTime)} ${subjects.find((sub) => sub.id === chosenIds[s])?.name || ""}学习`,
          ]
        )
        totalInserted++
        totalMinutesAll += rawMinutes
      }
    }

    for (const sub of subjects) {
      await conn.query(
        `UPDATE subjects SET total_duration_minutes = (
           SELECT COALESCE(SUM(weighted_duration_minutes), 0)
           FROM study_sessions
           WHERE subject_id = ?
         ) WHERE id = ?`,
        [sub.id, sub.id]
      )
    }

    await conn.commit()
    console.log(`已插入 ${totalInserted} 条记录，总原时长 ${totalMinutesAll} 分钟 (${(totalMinutesAll / 60).toFixed(1)} 小时)`)
    console.log(`日均 ${(totalMinutesAll / 61).toFixed(0)} 分钟 (${(totalMinutesAll / 61 / 60).toFixed(1)} 小时)`)

    const [[{ cnt }]] = await conn.query(
      `SELECT COUNT(DISTINCT DATE(start_time)) AS cnt FROM study_sessions
       WHERE start_time >= '2026-03-01' AND start_time <= '2026-04-30 23:59:59'`
    )
    console.log(`覆盖 ${cnt} 个不同日期`)
  } catch (err) {
    await conn.rollback()
    console.error("插入失败:", err.message)
    throw err
  } finally {
    conn.release()
    await pool.end()
  }
}

main()
