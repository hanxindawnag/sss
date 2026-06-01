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
    } else break
  }
  return streak
}

async function calcWeightedMinutes(conn, subjectId, rawMinutes, sessionDate) {
  const streakDays = await calcStreakDays(conn, subjectId, sessionDate)
  const totalStreak = streakDays + 1
  let bonus = 1.0
  if (totalStreak >= 7) bonus = 1.2
  else if (totalStreak >= 3) bonus = 1.1
  return Math.round(rawMinutes * bonus)
}

function distribute(total, n) {
  const parts = []
  let remaining = total
  const weights = Array.from({ length: n }, () => Math.random())
  const totalWeight = weights.reduce((s, w) => s + w, 0)
  for (let i = 0; i < n - 1; i++) {
    const share = Math.round((weights[i] / totalWeight) * total)
    parts.push(Math.max(20, share))
    remaining -= parts[parts.length - 1]
  }
  parts.push(Math.max(20, remaining))
  return parts
}

async function main() {
  const [subjects] = await pool.query("SELECT id, name FROM subjects ORDER BY id")
  const subjectIds = subjects.map((s) => s.id)

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    const [del] = await conn.query(
      "DELETE FROM study_sessions WHERE start_time < ?",
      ["2026-03-01 00:00:00"]
    )
    console.log(`已清除3月1日之前的 ${del.affectedRows} 条记录`)

    const [dailyRows] = await conn.query(
      `SELECT DATE(start_time) AS day, SUM(duration_minutes) AS total
       FROM study_sessions
       WHERE start_time >= '2026-03-01' AND start_time <= '2026-04-30 23:59:59'
       GROUP BY DATE(start_time)`
    )

    const dailyMap = {}
    for (const r of dailyRows) {
      const d = fmtDate(r.day instanceof Date ? r.day : new Date(r.day))
      dailyMap[d] = Number(r.total)
    }

    let supplemented = 0
    for (let m = 3; m <= 4; m++) {
      const daysInMonth = m === 3 ? 31 : 30
      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(2026, m - 1, d)
        const key = fmtDate(date)
        const existing = dailyMap[key] || 0
        if (existing >= 360 && existing <= 600) continue

        if (existing > 0) {
          await conn.query(
            "DELETE FROM study_sessions WHERE DATE(start_time) = ?",
            [key]
          )
          console.log(`${key}: 原${existing}分钟 不符(6-10h)，重新生成`)
        } else {
          console.log(`${key}: 无数据，补充`)
        }

        const dailyTotal = randInt(360, 600)
        const numSubjects = randInt(1, Math.min(3, subjectIds.length))
        const chosenIds = []
        for (let i = 0; i < numSubjects; i++) {
          const pickId = pick(subjectIds)
          if (!chosenIds.includes(pickId)) chosenIds.push(pickId)
        }
        const parts = distribute(dailyTotal, chosenIds.length)

        for (let s = 0; s < chosenIds.length; s++) {
          const raw = parts[s]
          const hour = randInt(8, 20)
          const startTime = new Date(2026, m - 1, d, hour, randInt(0, 30), 0)
          const endTime = new Date(startTime.getTime() + raw * 60000)
          const weighted = await calcWeightedMinutes(conn, chosenIds[s], raw, startTime)

          await conn.query(
            `INSERT INTO study_sessions
             (subject_id, start_time, end_time, duration_minutes, weighted_duration_minutes, is_weighted, source, note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [chosenIds[s], fmtDateTime(startTime), fmtDateTime(endTime), raw, weighted, 1, "manual",
              `${key} ${subjects.find((sub) => sub.id === chosenIds[s])?.name || ""}学习`]
          )
          supplemented++
        }
      }
    }

    for (const sub of subjects) {
      await conn.query(
        `UPDATE subjects SET total_duration_minutes = (
           SELECT COALESCE(SUM(weighted_duration_minutes), 0) FROM study_sessions WHERE subject_id = ?
         ) WHERE id = ?`,
        [sub.id, sub.id]
      )
    }

    await conn.commit()
    console.log(`补充/重新生成 ${supplemented} 条记录`)

    const [[{ cnt }]] = await conn.query(
      `SELECT COUNT(DISTINCT DATE(start_time)) AS cnt FROM study_sessions
       WHERE start_time >= '2026-03-01' AND start_time <= '2026-04-30 23:59:59'`
    )
    const [[{ total }]] = await conn.query(
      `SELECT SUM(duration_minutes) AS total FROM study_sessions
       WHERE start_time >= '2026-03-01' AND start_time <= '2026-04-30 23:59:59'`
    )
    console.log(`覆盖 ${cnt} 天，总时长 ${total} 分钟 (${(total/60).toFixed(1)}小时)，日均 ${(total/cnt).toFixed(0)} 分钟`)
  } catch (err) {
    await conn.rollback()
    console.error("失败:", err.message)
    throw err
  } finally {
    conn.release()
    await pool.end()
  }
}

main()
