import { pool } from "../db.js";

let tableReady = false;

async function ensureTable() {
  if (tableReady) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS prediction_cache (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      data_fingerprint VARCHAR(128) NOT NULL,
      predictions JSON NOT NULL,
      pred_dates JSON NOT NULL,
      mae FLOAT,
      data_snapshot JSON NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_fingerprint (data_fingerprint)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  tableReady = true;
}

export function registerPredictRoutes(app) {
  app.get("/api/analytics/daily-sequence", async (_req, res) => {
    try {
      const [rows] = await pool.query(
        `SELECT DATE(start_time) AS day, SUM(duration_minutes) AS minutes
         FROM study_sessions
         GROUP BY DATE(start_time)
         HAVING minutes > 0
         ORDER BY day`
      );
      const items = rows.map((r) => ({
        day: r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10),
        minutes: Number(r.minutes),
      }));
      res.json({ ok: true, items });
    } catch (error) {
      console.error("[predict] daily-sequence error:", error);
      res.status(500).json({ ok: false, error: "Failed to fetch daily sequence" });
    }
  });

  app.get("/api/predict/check", async (req, res) => {
    try {
      await ensureTable();
      const { fingerprint } = req.query;
      if (!fingerprint) {
        return res.status(400).json({ ok: false, error: "Missing fingerprint" });
      }
      const [rows] = await pool.query(
        "SELECT * FROM prediction_cache WHERE data_fingerprint = ? ORDER BY created_at DESC LIMIT 1",
        [fingerprint]
      );
      if (rows.length === 0) {
        return res.json({ ok: true, cached: false });
      }
      const row = rows[0];
      res.json({
        ok: true,
        cached: true,
        predictions: JSON.parse(row.predictions),
        predDates: JSON.parse(row.pred_dates),
        mae: row.mae,
        createdAt: row.created_at,
      });
    } catch (error) {
      console.error("[predict] check error:", error);
      res.status(500).json({ ok: false, error: "Failed to check prediction cache" });
    }
  });

  app.post("/api/predict/save", async (req, res) => {
    try {
      await ensureTable();
      const { fingerprint, predictions, predDates, mae, dataSnapshot } = req.body;
      if (!fingerprint || !predictions || !predDates) {
        return res.status(400).json({ ok: false, error: "Missing required fields" });
      }
      await pool.query(
        `INSERT INTO prediction_cache (data_fingerprint, predictions, pred_dates, mae, data_snapshot)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE predictions = VALUES(predictions), pred_dates = VALUES(pred_dates),
           mae = VALUES(mae), data_snapshot = VALUES(data_snapshot), created_at = CURRENT_TIMESTAMP`,
        [fingerprint, JSON.stringify(predictions), JSON.stringify(predDates), mae, JSON.stringify(dataSnapshot)]
      );
      res.json({ ok: true });
    } catch (error) {
      console.error("[predict] save error:", error);
      res.status(500).json({ ok: false, error: "Failed to save prediction" });
    }
  });
}
