import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createVerifiedBackup } from "./backup-db.mjs";
import { restoreDatabase } from "./restore-db.mjs";

test("creates an integrity-checked, readable SQLite snapshot", async (context) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "kavin-health-backup-test-"));
  context.after(() => rm(directory, { recursive: true, force: true }));

  const source = path.join(directory, "health.db");
  const db = new DatabaseSync(source);
  db.exec("CREATE TABLE records(id INTEGER PRIMARY KEY, value TEXT); INSERT INTO records(value) VALUES ('private test')");
  db.close();

  const result = await createVerifiedBackup({
    databasePath: source,
    backupDirectory: path.join(directory, "backups"),
    now: new Date("2026-01-02T03:04:05.000Z"),
  });

  assert.equal(result.tableCount, 1);
  assert.ok(result.bytes > 0);
  const backup = new DatabaseSync(result.destination, { readOnly: true });
  try {
    assert.equal(backup.prepare("SELECT value FROM records").get()?.value, "private test");
    assert.equal(backup.prepare("PRAGMA integrity_check").get()?.integrity_check, "ok");
  } finally {
    backup.close();
  }
});

test("refuses to create a backup when the source database is missing", async () => {
  await assert.rejects(
    createVerifiedBackup({ databasePath: path.join(os.tmpdir(), "missing-health-test.db") }),
    /database file does not exist/,
  );
});

test("restores a verified snapshot while preserving the current database", async (context) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "kavin-health-restore-test-"));
  context.after(() => rm(directory, { recursive: true, force: true }));

  const source = path.join(directory, "source.db");
  const destination = path.join(directory, "live.db");
  const backupDirectory = path.join(directory, "backups");
  const sourceDb = new DatabaseSync(source);
  sourceDb.exec("CREATE TABLE records(id INTEGER PRIMARY KEY, value TEXT); INSERT INTO records(value) VALUES ('snapshot')");
  sourceDb.close();
  const snapshot = await createVerifiedBackup({ databasePath: source, backupDirectory });

  const liveDb = new DatabaseSync(destination);
  liveDb.exec("CREATE TABLE records(id INTEGER PRIMARY KEY, value TEXT); INSERT INTO records(value) VALUES ('current')");
  liveDb.close();

  const result = await restoreDatabase({
    backupPath: snapshot.destination,
    databasePath: destination,
    now: new Date("2026-01-02T03:04:05.000Z"),
  });
  assert.equal(result.tableCount, 1);
  assert.ok(result.preserved);

  const restored = new DatabaseSync(destination, { readOnly: true });
  const preserved = new DatabaseSync(result.preserved, { readOnly: true });
  try {
    assert.equal(restored.prepare("SELECT value FROM records").get()?.value, "snapshot");
    assert.equal(preserved.prepare("SELECT value FROM records").get()?.value, "current");
  } finally {
    restored.close();
    preserved.close();
  }
});
