import { DatabaseSync } from "node:sqlite";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

function sqlString(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

export async function createVerifiedBackup({
  databasePath = process.env.HEALTH_DB_PATH,
  backupDirectory = process.env.HEALTH_BACKUP_DIR,
  now = new Date(),
} = {}) {
  if (!databasePath) throw new Error("HEALTH_DB_PATH must point to the live SQLite database.");
  const source = path.resolve(databasePath);
  const sourceInfo = await stat(source).catch(() => null);
  if (!sourceInfo?.isFile()) throw new Error("The configured health database file does not exist.");

  const destinationDirectory = path.resolve(backupDirectory || path.join(path.dirname(source), "backups"));
  if (destinationDirectory === source || destinationDirectory.startsWith(`${source}${path.sep}`)) {
    throw new Error("The backup directory must not be inside the database file path.");
  }
  await mkdir(destinationDirectory, { recursive: true, mode: 0o700 });

  const timestamp = now.toISOString().replaceAll(/[-:.]/g, "").replace("T", "-").replace("Z", "");
  const destination = path.join(destinationDirectory, `health-${timestamp}.sqlite`);
  const db = new DatabaseSync(source, { readOnly: true });
  try {
    db.exec(`VACUUM INTO ${sqlString(destination)}`);
  } finally {
    db.close();
  }

  const backup = new DatabaseSync(destination, { readOnly: true });
  try {
    const integrity = backup.prepare("PRAGMA integrity_check").get();
    if (integrity?.integrity_check !== "ok") {
      throw new Error("SQLite integrity verification failed for the new backup.");
    }
    const tableCount = Number(
      backup.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get()?.count,
    );
    if (tableCount < 1) throw new Error("The backup contains no application tables.");
    return { destination, bytes: (await stat(destination)).size, tableCount };
  } finally {
    backup.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const backup = await createVerifiedBackup();
    console.log(`Verified SQLite backup created (${backup.tableCount} tables, ${backup.bytes} bytes).`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Backup failed.");
    process.exitCode = 1;
  }
}
