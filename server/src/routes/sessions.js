import { pool } from "../db.js";
import { durationMinutes, toDateTime } from "../utils.js";

function formatDateOnly(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// 计算连续学习同一科目的天数（截止到 targetDate 前一天）
async function calcStreakDays(conn, subjectId, targetDate) {
  const targetDateStr = targetDate.toISOString().slice(0, 10);
  // 获取该科目所有有学习记录的日期（不含当天），倒序排列
  const [rows] = await conn.query(
    `SELECT DISTINCT DATE(start_time) AS day
     FROM study_sessions
     WHERE subject_id = ? AND DATE(start_time) < ?
     ORDER BY day DESC`,
    [subjectId, targetDateStr]
  );

  let streak = 0;
  let checkDate = new Date(targetDate);
  checkDate.setDate(checkDate.getDate() - 1);

  for (const row of rows) {
    const rowDate = row.day.toISOString ? row.day.toISOString().slice(0, 10) : String(row.day);
    if (rowDate === checkDate.toISOString().slice(0, 10)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

// 计算加权后的学时（含难度权重和连续学习奖励）
async function calcWeightedMinutes(conn, subjectId, rawMinutes, sessionDate) {
  const streakDays = await calcStreakDays(conn, subjectId, sessionDate);

  const totalStreak = streakDays + 1;
  let bonusMultiplier = 1.0;
  if (totalStreak >= 7) bonusMultiplier = 1.2;
  else if (totalStreak >= 3) bonusMultiplier = 1.1;

  return Math.round(rawMinutes * bonusMultiplier);
}

export function registerSessionRoutes(app) {
  app.get("/api/study-sessions", async (req, res) => {
    const { from, to, subjectId, taskId } = req.query;
    const filters = [];
    const params = [];
    let fromDate = from ? new Date(`${from}T00:00:00`) : new Date(Date.now() - 6 * 24 * 3600 * 1000);
    let toDate = to ? new Date(`${to}T23:59:59`) : new Date();

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || toDate < fromDate) {
      return res.status(400).json({ ok: false, error: "Invalid date range" });
    }

    filters.push("ss.start_time >= ?");
    params.push(fromDate);
    filters.push("ss.start_time <= ?");
    params.push(toDate);

    if (subjectId) {
      filters.push("ss.subject_id = ?");
      params.push(Number(subjectId));
    }
    if (taskId) {
      filters.push("ss.task_id = ?");
      params.push(Number(taskId));
    }

    const [rows] = await pool.query(
      `SELECT ss.id, ss.subject_id AS subjectId, s.name AS subjectName, ss.task_id AS taskId,
              t.title AS taskTitle, ss.task_content AS taskContent, ss.start_time AS startTime, ss.end_time AS endTime,
              ss.duration_minutes AS durationMinutes, ss.weighted_duration_minutes AS weightedDurationMinutes,
              ss.is_weighted AS isWeighted, ss.source, ss.note
       FROM study_sessions ss
       JOIN subjects s ON s.id = ss.subject_id
       LEFT JOIN tasks t ON t.id = ss.task_id
       WHERE ${filters.join(" AND ")}
       ORDER BY ss.start_time DESC`,
      params
    );

    res.json({ ok: true, items: rows, meta: { from: formatDateOnly(fromDate), to: formatDateOnly(toDate) } });
  });

  app.post("/api/study-sessions", async (req, res) => {
    const subjectId = Number(req.body?.subjectId);
    const taskId = req.body?.taskId ? Number(req.body.taskId) : null;
    const taskContent = String(req.body?.taskContent || "").trim();
    const source = req.body?.source || "manual";
    const note = String(req.body?.note || "").trim();
    const start = toDateTime(req.body?.startTime);
    const end = toDateTime(req.body?.endTime);
    const isWeighted = req.body?.isWeighted !== false;

    if (!Number.isInteger(subjectId) || subjectId <= 0) return res.status(400).json({ ok: false, error: "subjectId is required" });
    if (!["manual", "pomodoro"].includes(source)) return res.status(400).json({ ok: false, error: "Invalid source" });
    if (!start || !end || end <= start) return res.status(400).json({ ok: false, error: "Invalid time range" });

    const minutes = durationMinutes(start, end);
    if (minutes <= 0) return res.status(400).json({ ok: false, error: "Duration must be positive" });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let weighted = minutes;
      if (isWeighted) {
        weighted = await calcWeightedMinutes(conn, subjectId, minutes, start);
      }

      const [result] = await conn.query(
        `INSERT INTO study_sessions (subject_id, task_id, task_content, start_time, end_time, duration_minutes, weighted_duration_minutes, is_weighted, source, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [subjectId, taskId, taskContent || null, start, end, minutes, weighted, isWeighted ? 1 : 0, source, note || null]
      );

      await conn.query(
        `UPDATE subjects SET total_duration_minutes = (
           SELECT COALESCE(SUM(weighted_duration_minutes), 0)
           FROM study_sessions
           WHERE subject_id = ?
         ) WHERE id = ?`,
        [subjectId, subjectId]
      );

      await conn.commit();
      res.json({ ok: true, item: { id: result.insertId, subjectId, taskId, taskContent, startTime: start, endTime: end, durationMinutes: minutes, weightedDurationMinutes: weighted, isWeighted, source, note } });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  });

  app.delete("/api/study-sessions/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [[session]] = await conn.query(
        "SELECT subject_id FROM study_sessions WHERE id = ?",
        [id]
      );
      if (!session) {
        await conn.rollback();
        return res.status(404).json({ ok: false, error: "Record not found" });
      }

      await conn.query("DELETE FROM study_sessions WHERE id = ?", [id]);

      await conn.query(
        `UPDATE subjects SET total_duration_minutes = (
           SELECT COALESCE(SUM(weighted_duration_minutes), 0)
           FROM study_sessions
           WHERE subject_id = ?
         ) WHERE id = ?`,
        [session.subject_id, session.subject_id]
      );

      await conn.commit();
      res.json({ ok: true });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  });
}
