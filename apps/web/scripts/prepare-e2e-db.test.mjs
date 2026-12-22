import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prepareE2eDatabase } from "./prepare-e2e-db.mjs";

test("prepares exactly 10,127 isolated daily steps and is idempotent", async (context) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "kavin-health-e2e-fixture-"));
  context.after(() => rm(directory, { recursive: true, force: true }));

  const databasePath = path.join(directory, "e2e.db");
  const db = new DatabaseSync(databasePath);
  db.exec(
    `CREATE TABLE health_records (
      id TEXT PRIMARY KEY, date TEXT NOT NULL, type TEXT NOT NULL, value REAL NOT NULL,
      unit TEXT NOT NULL, source TEXT NOT NULL, source_label TEXT NOT NULL,
      recorded_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
    );
    INSERT INTO health_records VALUES ('seed', '2026-12-22', 'steps', 8420, 'steps', 'demo', 'fixture', '2026-12-22T23:59:00', 1);`,
  );
  db.close();

  const fixedNow = new Date(2026, 11, 22, 12);
  prepareE2eDatabase(databasePath, fixedNow);
  prepareE2eDatabase(databasePath, fixedNow);
  const check = new DatabaseSync(databasePath, { readOnly: true });
  try {
    assert.equal(
      check.prepare("SELECT SUM(value) AS steps FROM health_records WHERE date = '2026-12-22' AND type = 'steps'").get()?.steps,
      10_127,
    );
    assert.equal(check.prepare("SELECT COUNT(*) AS count FROM health_records WHERE id = 'ci-over-goal-steps'").get()?.count, 1);
  } finally {
    check.close();
  }
});
