import { pool } from "../db.js";

const DIFFICULTY_WEIGHTS = { 1: 1.0, 2: 1.2, 3: 1.5, 4: 1.8, 5: 2.0 };

export { DIFFICULTY_WEIGHTS };

export function registerSubjectRoutes(app) {
  app.get("/api/subjects", async (_req, res) => {
    const [rows] = await pool.query(
      "SELECT id, name, total_duration_minutes AS totalDurationMinutes, target_duration_minutes AS targetDurationMinutes, estimated_difficulty_level AS estimatedDifficultyLevel FROM subjects ORDER BY id DESC"
    );
    res.json({ ok: true, items: rows });
  });

  app.post("/api/subjects", async (req, res) => {
    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ ok: false, error: "Subject name is required" });

    const [dup] = await pool.query("SELECT id FROM subjects WHERE name = ? LIMIT 1", [name]);
    if (dup.length) return res.status(400).json({ ok: false, error: "Subject already exists" });

    const [result] = await pool.query("INSERT INTO subjects (name) VALUES (?)", [name]);
    res.json({ ok: true, item: { id: result.insertId, name, totalDurationMinutes: 0, targetDurationMinutes: 0, estimatedDifficultyLevel: 1 } });
  });

  app.get("/api/subjects/progress-segments", async (_req, res) => {
    const [subjects] = await pool.query(
      `SELECT id, name,
              total_duration_minutes AS totalDurationMinutes,
              target_duration_minutes AS targetDurationMinutes,
              estimated_difficulty_level AS estimatedDifficultyLevel
       FROM subjects ORDER BY id DESC`
    );

    if (subjects.length === 0) return res.json({ ok: true, items: [] });

    const subjectIds = subjects.map((s) => s.id);
    const [sessions] = await pool.query(
      `SELECT ss.id, ss.subject_id AS subjectId, ss.start_time AS startTime,
              ss.duration_minutes AS durationMinutes,
              ss.weighted_duration_minutes AS weightedDurationMinutes,
              ss.is_weighted AS isWeighted
       FROM study_sessions ss
       WHERE ss.subject_id IN (?)
       ORDER BY ss.start_time ASC`,
      [subjectIds]
    );

    const sessionMap = {};
    for (const sess of sessions) {
      if (!sessionMap[sess.subjectId]) sessionMap[sess.subjectId] = [];
      sessionMap[sess.subjectId].push({
        id: sess.id,
        startTime: sess.startTime,
        durationMinutes: sess.durationMinutes,
        weightedDurationMinutes: sess.weightedDurationMinutes,
        isWeighted: Boolean(sess.isWeighted),
      });
    }

    const items = subjects.map((s) => ({
      subjectId: s.id,
      subjectName: s.name,
      totalDurationMinutes: s.totalDurationMinutes,
      targetDurationMinutes: s.targetDurationMinutes,
      estimatedDifficultyLevel: s.estimatedDifficultyLevel,
      segments: sessionMap[s.id] || [],
    }));

    res.json({ ok: true, items });
  });

  app.put("/api/subjects/:id", async (req, res) => {
    const id = Number(req.params.id);
    const name = String(req.body?.name || "").trim();
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });
    if (!name) return res.status(400).json({ ok: false, error: "Subject name is required" });

    const [dup] = await pool.query("SELECT id FROM subjects WHERE name = ? AND id <> ? LIMIT 1", [name, id]);
    if (dup.length) return res.status(400).json({ ok: false, error: "Subject already exists" });

    const [result] = await pool.query("UPDATE subjects SET name = ? WHERE id = ?", [name, id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Subject not found" });

    res.json({ ok: true, item: { id, name } });
  });

  app.put("/api/subjects/:id/target", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    const target = Number(req.body?.targetDurationMinutes);
    if (!Number.isInteger(target) || target < 0 || target > 100000) {
      return res.status(400).json({ ok: false, error: "targetDurationMinutes must be a non-negative integer (max 100000)" });
    }

    const [result] = await pool.query("UPDATE subjects SET target_duration_minutes = ? WHERE id = ?", [target, id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Subject not found" });

    res.json({ ok: true, item: { id, targetDurationMinutes: target } });
  });

  app.put("/api/subjects/:id/difficulty", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    const level = Number(req.body?.estimatedDifficultyLevel);
    if (!Number.isInteger(level) || level < 1 || level > 5) {
      return res.status(400).json({ ok: false, error: "estimatedDifficultyLevel must be an integer between 1 and 5" });
    }

    const [result] = await pool.query("UPDATE subjects SET estimated_difficulty_level = ? WHERE id = ?", [level, id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Subject not found" });

    res.json({ ok: true, item: { id, estimatedDifficultyLevel: level } });
  });

  app.delete("/api/subjects/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    try {
      const [[{ cnt: sessionCnt }]] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM study_sessions WHERE subject_id = ?", [id]
      );
      const [[{ cnt: taskCnt }]] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM tasks WHERE subject_id = ?", [id]
      );
      if (sessionCnt > 0 || taskCnt > 0) {
        return res.status(400).json({
          ok: false,
          error: `该科目下还有 ${sessionCnt} 条学习记录和 ${taskCnt} 个任务，请先清理后再删除`,
        });
      }

      const [result] = await pool.query("DELETE FROM subjects WHERE id = ?", [id]);
      if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Subject not found" });

      res.json({ ok: true });
    } catch (error) {
      console.error("[subjects] delete error:", error);
      res.status(500).json({ ok: false, error: "Failed to delete subject" });
    }
  });
}
