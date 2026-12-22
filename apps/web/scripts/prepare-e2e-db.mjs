import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function prepareE2eDatabase(databasePath, now = new Date()) {
  if (!databasePath) throw new Error("HEALTH_DB_PATH must point to the isolated e2e database.");
  const db = new DatabaseSync(databasePath);
  try {
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const row = db
      .prepare("SELECT COALESCE(SUM(value), 0) AS steps FROM health_records WHERE date = ? AND type = 'steps'")
      .get(date);
    const stepsToAdd = Math.max(0, 10_127 - Number(row?.steps ?? 0));
    if (stepsToAdd > 0) {
      db.prepare(
        `INSERT INTO health_records
          (id, date, type, value, unit, source, source_label, recorded_at, is_demo)
         VALUES (?, ?, 'steps', ?, 'steps', 'manual', 'Isolated e2e fixture', ?, 0)`,
      ).run("ci-over-goal-steps", date, stepsToAdd, `${date}T23:58:00`);
    }
  } finally {
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  prepareE2eDatabase(process.env.HEALTH_DB_PATH);
}
