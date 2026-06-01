import { pool } from "../db.js";

function dateOnly(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mondayOf(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function totalMinutes(from, to) {
  const [[row]] = await pool.query(
    "SELECT COALESCE(SUM(duration_minutes),0) AS total FROM study_sessions WHERE start_time >= ? AND start_time <= ?",
    [from, to]
  );
  return Number(row.total || 0);
}

async function topSubject(from, to) {
  const [rows] = await pool.query(
    `SELECT s.name AS subjectName, SUM(ss.duration_minutes) AS minutes
     FROM study_sessions ss JOIN subjects s ON s.id = ss.subject_id
     WHERE ss.start_time >= ? AND ss.start_time <= ?
     GROUP BY s.id, s.name
     ORDER BY minutes DESC
     LIMIT 1`,
    [from, to]
  );
  return rows[0] || null;
}

export function registerReportRoutes(app) {
  app.get("/api/reports/weekly", async (req, res) => {
    const weekStart = req.query.weekStart ? new Date(`${req.query.weekStart}T00:00:00`) : mondayOf(new Date());
    if (Number.isNaN(weekStart.getTime())) return res.status(400).json({ ok: false, error: "Invalid weekStart" });

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const prevStart = new Date(weekStart);
    prevStart.setDate(prevStart.getDate() - 7);
    const prevEnd = new Date(weekEnd);
    prevEnd.setDate(prevEnd.getDate() - 7);

    const [curr, prev, top] = await Promise.all([
      totalMinutes(weekStart, weekEnd),
      totalMinutes(prevStart, prevEnd),
      topSubject(weekStart, weekEnd),
    ]);

    const growth = prev === 0 ? (curr > 0 ? 100 : 0) : Number((((curr - prev) / prev) * 100).toFixed(1));
    const item = {
      weekStart: dateOnly(weekStart),
      weekEnd: dateOnly(weekEnd),
      totalMinutes: curr,
      totalHours: Number((curr / 60).toFixed(1)),
      deltaPercentVsPrevWeek: growth,
      topSubject: top,
      summaryText: `本周总学习时长 ${(curr / 60).toFixed(2)} 小时，较上周变化 ${growth}%`,
    };

    res.json({ ok: true, item, text: item.summaryText });
  });

  app.get("/api/reports/monthly", async (req, res) => {
    const month = String(req.query.month || dateOnly(new Date()).slice(0, 7));
    const [y, m] = month.split("-").map(Number);
    if (!y || !m) return res.status(400).json({ ok: false, error: "Invalid month" });

    const from = new Date(y, m - 1, 1, 0, 0, 0, 0);
    const to = new Date(y, m, 0, 23, 59, 59, 999);
    const prevFrom = new Date(y, m - 2, 1, 0, 0, 0, 0);
    const prevTo = new Date(y, m - 1, 0, 23, 59, 59, 999);

    const [curr, prev, top] = await Promise.all([totalMinutes(from, to), totalMinutes(prevFrom, prevTo), topSubject(from, to)]);
    const growth = prev === 0 ? (curr > 0 ? 100 : 0) : Number((((curr - prev) / prev) * 100).toFixed(1));

    const item = {
      month,
      rangeStart: dateOnly(from),
      rangeEnd: dateOnly(to),
      totalMinutes: curr,
      totalHours: Number((curr / 60).toFixed(1)),
      deltaPercentVsPrevMonth: growth,
      topSubject: top,
      summaryText: `${month} 总学习时长 ${(curr / 60).toFixed(2)} 小时，较上月变化 ${growth}%`,
    };

    res.json({ ok: true, item, text: item.summaryText });
  });
}
