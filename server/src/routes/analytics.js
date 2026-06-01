import { pool } from "../db.js";

const TZ_OFFSET_HOURS = 8;

function parseRange(queryFrom, queryTo) {
  const to = queryTo ? new Date(`${queryTo}T23:59:59`) : new Date();
  const from = queryFrom ? new Date(`${queryFrom}T00:00:00`) : new Date(to.getTime() - 6 * 24 * 3600 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) return null;
  return { from, to };
}

function dateOnly(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLocalDate(date) {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return String(date).slice(0, 10);
  const offsetMs = TZ_OFFSET_HOURS * 3600 * 1000;
  const local = new Date(d.getTime() + offsetMs);
  return local.toISOString().slice(0, 10);
}

function localWeekday(date) {
  if (date == null) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const offsetMs = TZ_OFFSET_HOURS * 3600 * 1000;
  const local = new Date(d.getTime() + offsetMs);
  const day = local.getUTCDay();
  return day === 0 ? 6 : day - 1;
}

export function registerAnalyticsRoutes(app) {
  app.get("/api/analytics/daily", async (req, res) => {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) return res.status(400).json({ ok: false, error: "Invalid date range" });

    const [rows] = await pool.query(
      `SELECT DATE(start_time) AS day, SUM(duration_minutes) AS minutes
       FROM study_sessions
       WHERE start_time >= ? AND start_time <= ?
       GROUP BY DATE(start_time)
       ORDER BY day`,
      [range.from, range.to]
    );

    const items = rows.map((r) => ({ day: formatLocalDate(r.day), minutes: r.minutes }));
    res.json({ ok: true, items, meta: { from: dateOnly(range.from), to: dateOnly(range.to) } });
  });

  app.get("/api/analytics/by-subject", async (req, res) => {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) return res.status(400).json({ ok: false, error: "Invalid date range" });

    const [rows] = await pool.query(
      `SELECT s.id AS subjectId, s.name AS subjectName,
              SUM(ss.duration_minutes) AS minutes,
              s.target_duration_minutes AS targetMinutes,
              ROUND(
                CASE WHEN s.target_duration_minutes > 0
                     THEN LEAST(SUM(ss.duration_minutes) / s.target_duration_minutes * 100, 100)
                     ELSE 0 END, 1
              ) AS completionPercent
       FROM study_sessions ss
       JOIN subjects s ON s.id = ss.subject_id
       WHERE ss.start_time >= ? AND ss.start_time <= ?
       GROUP BY s.id, s.name, s.target_duration_minutes
       ORDER BY minutes DESC`,
      [range.from, range.to]
    );

    res.json({ ok: true, items: rows, meta: { from: dateOnly(range.from), to: dateOnly(range.to) } });
  });

  app.get("/api/analytics/heatmap", async (req, res) => {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) return res.status(400).json({ ok: false, error: "Invalid date range" });

    const [rows] = await pool.query(
      `SELECT DATE(start_time) AS day, WEEKDAY(start_time) AS weekday, SUM(duration_minutes) AS minutes
       FROM study_sessions
       WHERE start_time >= ? AND start_time <= ?
       GROUP BY DATE(start_time), WEEKDAY(start_time)
       ORDER BY day`,
      [range.from, range.to]
    );

    const items = rows.map((r) => ({
      day: formatLocalDate(r.day),
      weekday: localWeekday(r.day),
      minutes: r.minutes,
    }));
    res.json({ ok: true, items, meta: { from: dateOnly(range.from), to: dateOnly(range.to) } });
  });

  app.get("/api/analytics/weekly-heatmap", async (req, res) => {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) return res.status(400).json({ ok: false, error: "Invalid date range" });

    const [rows] = await pool.query(
      `SELECT DATE(start_time) AS day, WEEKDAY(start_time) AS weekday, SUM(duration_minutes) AS minutes
       FROM study_sessions
       WHERE start_time >= ? AND start_time <= ?
       GROUP BY DATE(start_time), WEEKDAY(start_time)
       ORDER BY day`,
      [range.from, range.to]
    );

    const items = rows.map((r) => ({
      day: formatLocalDate(r.day),
      weekday: localWeekday(r.day),
      minutes: r.minutes,
    }));
    res.json({ ok: true, items, meta: { from: dateOnly(range.from), to: dateOnly(range.to) } });
  });

  app.get("/api/analytics/summary", async (req, res) => {
    const range = parseRange(req.query.from, req.query.to);
    if (!range) return res.status(400).json({ ok: false, error: "Invalid date range" });

    const days = Math.floor((range.to - range.from) / (24 * 3600 * 1000)) + 1;
    const prevTo = new Date(range.from.getTime() - 1000);
    const prevFrom = new Date(prevTo.getTime() - (days - 1) * 24 * 3600 * 1000);

    const [[current]] = await pool.query(
      "SELECT COALESCE(SUM(duration_minutes), 0) AS totalMinutes FROM study_sessions WHERE start_time >= ? AND start_time <= ?",
      [range.from, range.to]
    );
    const [[prev]] = await pool.query(
      "SELECT COALESCE(SUM(duration_minutes), 0) AS totalMinutes FROM study_sessions WHERE start_time >= ? AND start_time <= ?",
      [prevFrom, prevTo]
    );
    const [topRows] = await pool.query(
      `SELECT s.name AS subjectName, SUM(ss.duration_minutes) AS minutes
       FROM study_sessions ss JOIN subjects s ON s.id = ss.subject_id
       WHERE ss.start_time >= ? AND ss.start_time <= ?
       GROUP BY s.id, s.name
       ORDER BY minutes DESC
       LIMIT 1`,
      [range.from, range.to]
    );

    const total = Number(current.totalMinutes || 0);
    const prevTotal = Number(prev.totalMinutes || 0);
    const deltaPercentVsPrev = prevTotal === 0 ? (total > 0 ? 100 : 0) : Number((((total - prevTotal) / prevTotal) * 100).toFixed(1));

    res.json({
      ok: true,
      item: {
        totalMinutes: total,
        totalHours: Number((total / 60).toFixed(1)),
        deltaPercentVsPrev,
        streakDays: 0,
        topSubject: topRows[0] || null,
      },
      meta: { from: dateOnly(range.from), to: dateOnly(range.to) },
    });
  });

  app.get("/api/analytics/subject-progress", async (_req, res) => {
    const [rows] = await pool.query(
      `SELECT id AS subjectId, name AS subjectName,
              total_duration_minutes AS totalMinutes,
              target_duration_minutes AS targetMinutes,
              estimated_difficulty_level AS difficultyLevel,
              ROUND(
                CASE WHEN target_duration_minutes > 0
                     THEN LEAST(total_duration_minutes / target_duration_minutes * 100, 100)
                     ELSE 0 END, 1
              ) AS completionPercent,
              CASE WHEN target_duration_minutes > total_duration_minutes
                   THEN target_duration_minutes - total_duration_minutes
                   ELSE 0 END AS remainingMinutes
       FROM subjects
       ORDER BY completionPercent DESC, id ASC`
    );
    res.json({ ok: true, items: rows });
  });
}
