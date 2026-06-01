import { pool } from "../db.js";

function dateOnly(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function registerReminderRoutes(app) {
  app.get("/api/reminders", async (_req, res) => {
    try {
      const items = [];

      const [[lastStudy]] = await pool.query("SELECT MAX(DATE(start_time)) AS lastDay FROM study_sessions");
      if (!lastStudy.lastDay) {
        items.push({ code: "NO_DATA", level: "info", title: "暂无学习记录", message: "今天先完成一条学习记录吧。" });
      } else {
        const today = new Date();
        const last = new Date(`${lastStudy.lastDay}T00:00:00`);
        const diffDays = Math.floor((new Date(today.toDateString()) - last) / (24 * 3600 * 1000));
        if (diffDays >= 3) {
          items.push({
            code: "NO_STUDY_3_DAYS",
            level: "danger",
            title: "连续3天未学习",
            message: "你已经连续三天没有学习，建议先完成一个25分钟番茄钟任务。",
          });
        }
      }

      const [overdue] = await pool.query(
        "SELECT id, title, DATE_FORMAT(due_date, '%Y-%m-%d') AS dueDate FROM tasks WHERE status <> 'done' AND due_date IS NOT NULL AND due_date < CURDATE() ORDER BY due_date ASC LIMIT 5"
      );
      if (overdue.length) {
        items.push({
          code: "OVERDUE_TASKS",
          level: "warning",
          title: "存在逾期任务",
          message: `当前有 ${overdue.length} 个任务已逾期，请尽快处理或调整计划。`,
          meta: { tasks: overdue },
        });
      }

      if (!items.length) {
        items.push({ code: "ALL_GOOD", level: "success", title: "学习节奏稳定", message: "当前学习状态良好，继续保持。" });
      }

      res.json({ ok: true, items, generatedAt: dateOnly(new Date()) });
    } catch (error) {
      console.error("[reminders] error:", error);
      res.status(500).json({ ok: false, error: "Failed to generate reminders" });
    }
  });
}
