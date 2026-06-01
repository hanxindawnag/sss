import { pool } from "../db.js";

const VALID_STATUS = ["todo", "doing", "done"];

function parseDateOnly(input) {
  if (input === undefined) return undefined;
  if (!input) return null;
  const value = String(input);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "INVALID";
  return value;
}

export function registerTaskRoutes(app) {
  app.get("/api/tasks", async (req, res) => {
    const status = req.query.status;
    const params = [];
    const where = [];

    if (status) {
      if (!VALID_STATUS.includes(status)) {
        return res.status(400).json({ ok: false, error: "Invalid status" });
      }
      where.push("t.status = ?");
      params.push(status);
    }

    const [rows] = await pool.query(
      `SELECT t.id, t.title, t.description, t.status, t.subject_id AS subjectId, s.name AS subjectName,
              DATE_FORMAT(t.due_date, '%Y-%m-%d') AS dueDate,
              DATE_FORMAT(t.created_at, '%Y-%m-%d %H:%i:%s') AS createdAt
       FROM tasks t
       LEFT JOIN subjects s ON s.id = t.subject_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY t.id DESC`,
      params
    );

    res.json({ ok: true, items: rows });
  });

  app.post("/api/tasks", async (req, res) => {
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim();
    const subjectId = req.body?.subjectId ? Number(req.body.subjectId) : null;
    const dueDate = parseDateOnly(req.body?.dueDate);

    if (!title) return res.status(400).json({ ok: false, error: "Task title is required" });
    if (dueDate === "INVALID") return res.status(400).json({ ok: false, error: "Invalid dueDate format" });

    const [result] = await pool.query(
      "INSERT INTO tasks (title, description, subject_id, due_date) VALUES (?, ?, ?, ?)",
      [title, description || null, subjectId, dueDate ?? null]
    );

    res.json({ ok: true, item: { id: result.insertId, title, description, status: "todo", subjectId, dueDate: dueDate ?? null } });
  });

  app.put("/api/tasks/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    const title = req.body?.title;
    const description = req.body?.description;
    const subjectId = req.body?.subjectId;
    const dueDate = parseDateOnly(req.body?.dueDate);

    if (dueDate === "INVALID") return res.status(400).json({ ok: false, error: "Invalid dueDate format" });

    const sets = [];
    const params = [];

    if (title !== undefined) {
      const normalizedTitle = String(title).trim();
      if (!normalizedTitle) return res.status(400).json({ ok: false, error: "Task title is required" });
      sets.push("title = ?");
      params.push(normalizedTitle);
    }
    if (description !== undefined) {
      sets.push("description = ?");
      params.push(String(description || "").trim() || null);
    }
    if (subjectId !== undefined) {
      sets.push("subject_id = ?");
      params.push(subjectId ? Number(subjectId) : null);
    }
    if (dueDate !== undefined) {
      sets.push("due_date = ?");
      params.push(dueDate);
    }

    if (!sets.length) return res.status(400).json({ ok: false, error: "No fields to update" });

    params.push(id);
    const [result] = await pool.query(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`, params);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Task not found" });

    res.json({ ok: true });
  });

  app.patch("/api/tasks/:id/status", async (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });
    if (!VALID_STATUS.includes(status)) return res.status(400).json({ ok: false, error: "Invalid status" });

    const [result] = await pool.query("UPDATE tasks SET status = ? WHERE id = ?", [status, id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Task not found" });

    res.json({ ok: true });
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ ok: false, error: "Invalid id" });

    const [result] = await pool.query("DELETE FROM tasks WHERE id = ?", [id]);
    if (result.affectedRows === 0) return res.status(404).json({ ok: false, error: "Task not found" });

    res.json({ ok: true });
  });
}
