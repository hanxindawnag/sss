import express from "express";
import cors from "cors";
import { pool } from "./db.js";
import { registerSubjectRoutes } from "./routes/subjects.js";
import { registerTaskRoutes } from "./routes/tasks.js";
import { registerSessionRoutes } from "./routes/sessions.js";
import { registerAnalyticsRoutes } from "./routes/analytics.js";
import { registerReportRoutes } from "./routes/reports.js";
import { registerReminderRoutes } from "./routes/reminders.js";
import { registerPredictRoutes } from "./routes/predict.js";
import { getErrorMessage } from "./utils.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "study-admin-server", time: new Date().toISOString() });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS ok");
    res.json({ ok: true, db: rows[0]?.ok === 1 });
  } catch (error) {
    res.status(500).json({ ok: false, error: getErrorMessage(error) });
  }
});

registerSubjectRoutes(app);
registerTaskRoutes(app);
registerSessionRoutes(app);
registerAnalyticsRoutes(app);
registerReportRoutes(app);
registerReminderRoutes(app);
registerPredictRoutes(app);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ ok: false, error: getErrorMessage(error) });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`[server] listening on http://localhost:${port}`);
});
