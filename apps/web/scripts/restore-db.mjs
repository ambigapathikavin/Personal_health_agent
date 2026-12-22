import { DatabaseSync } from "node:sqlite";
import { access, copyFile, mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function assertValidDatabase(databasePath) {
  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const integrity = db.prepare("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") throw new Error("SQLite integrity verification failed.");
    const tableCount = Number(
      db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get()?.count,
    );
    if (tableCount < 1) throw new Error("The SQLite file contains no application tables.");
    return tableCount;
  } finally {
    db.close();
  }
}

export async function restoreDatabase({ backupPath, databasePath, now = new Date() }) {
  if (!backupPath || !databasePath) throw new Error("Pass both a verified backup file and a destination database path.");
  const source = path.resolve(backupPath);
  const destination = path.resolve(databasePath);
  if (source === destination) throw new Error("Backup and destination must be different files.");
  const sourceInfo = await stat(source).catch(() => null);
  if (!sourceInfo?.isFile()) throw new Error("The selected backup file does not exist.");
  if (await exists(`${destination}-wal`) || (await exists(`${destination}-shm`))) {
    throw new Error("SQLite WAL files exist. Stop the app and close its database before restoring.");
  }

  const tableCount = assertValidDatabase(source);
  await mkdir(path.dirname(destination), { recursive: true });
  const nonce = `${process.pid}-${now.getTime()}`;
  const staged = `${destination}.restore-${nonce}.tmp`;
  const preserved = `${destination}.pre-restore-${now.toISOString().replaceAll(/[-:.]/g, "")}.sqlite`;

  await copyFile(source, staged);
  try {
    assertValidDatabase(staged);
    const existing = await stat(destination).catch(() => null);
    if (existing?.isFile()) await rename(destination, preserved);
    await rename(staged, destination);
  } catch (error) {
    await rm(staged, { force: true });
    if (!(await exists(destination)) && (await exists(preserved))) await rename(preserved, destination);
    throw error;
  }

  return { destination, preserved: (await exists(preserved)) ? preserved : null, tableCount };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const result = await restoreDatabase({ backupPath: process.argv[2], databasePath: process.env.HEALTH_DB_PATH });
    console.log(`SQLite restore verified (${result.tableCount} tables). Existing database preserved: ${Boolean(result.preserved)}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Restore failed.");
    process.exitCode = 1;
  }
}
