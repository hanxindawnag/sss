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

function isWeekend(date) {
  const d = date.getDay()
  return d === 0 || d === 6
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

async function main() {
  const [[subject]] = await pool.query(
    "SELECT id, name FROM subjects WHERE name = ? LIMIT 1",
    ["计算机网络"]
  )
  if (!subject) {
    console.error("未找到「计算机网络」科目，请先创建")
    process.exit(1)
  }
  const subjectId = subject.id
  console.log(`科目: ${subject.name} (id=${subjectId})`)

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    await conn.query(
      "DELETE FROM study_sessions WHERE subject_id = ? AND start_time >= ? AND start_time <= ?",
      [subjectId, "2026-04-01 00:00:00", "2026-04-30 23:59:59"]
    )
    console.log("已清除 4 月份旧记录")

    let inserted = 0
    let prevDay = 0

    for (let day = 1; day <= 30; day++) {
      const d = new Date(2026, 3, day)
      const weekend = isWeekend(d)

      let baseMinutes
      if (weekend) {
        baseMinutes = randInt(25, 75)
      } else {
        baseMinutes = randInt(90, 160)
      }

      const trendBonus = Math.floor((day / 30) * 35)
      const noise = randInt(-10, 10)
      let rawMinutes = baseMinutes + trendBonus + noise
      rawMinutes = Math.max(20, Math.min(240, rawMinutes))

      const hour = randInt(8, 20)
      const startTime = new Date(2026, 3, day, hour, randInt(0, 30), 0)
      const endTime = new Date(startTime.getTime() + rawMinutes * 60000)

      const weightedMinutes = await calcWeightedMinutes(conn, subjectId, rawMinutes, startTime)

      await conn.query(
        `INSERT INTO study_sessions
         (subject_id, start_time, end_time, duration_minutes, weighted_duration_minutes, is_weighted, source, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          subjectId,
          fmtDateTime(startTime),
          fmtDateTime(endTime),
          rawMinutes,
          weightedMinutes,
          1,
          "manual",
          `${fmtDate(startTime)} 计算机网络学习`,
        ]
      )
      inserted++
      prevDay = day
    }

    await conn.query(
      `UPDATE subjects SET total_duration_minutes = (
         SELECT COALESCE(SUM(weighted_duration_minutes), 0)
         FROM study_sessions
         WHERE subject_id = ?
       ) WHERE id = ?`,
      [subjectId, subjectId]
    )

    await conn.commit()
    console.log(`已插入 ${inserted} 条学习记录`)

    const [[{ total }]] = await conn.query(
      "SELECT total_duration_minutes AS total FROM subjects WHERE id = ?",
      [subjectId]
    )
    console.log(`科目总加权时长: ${total} 分钟 (${(total / 60).toFixed(1)} 小时)`)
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
