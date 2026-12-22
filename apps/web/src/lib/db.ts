import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seedDemoWorkspace } from "./seed";
import { resolveDatabasePath } from "./deployment-safety";

declare global {
  var __kavinHealthDb: DatabaseSync | undefined;
  var __kavinHealthDbPath: string | undefined;
}

export function getDbPath(): string {
  return resolveDatabasePath({
    healthDbPath: process.env.HEALTH_DB_PATH,
    vercel: process.env.VERCEL,
    nodeEnv: process.env.NODE_ENV,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    allowedUserId: process.env.APP_ALLOWED_USER_ID,
    cwd: process.cwd(),
  });
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age > 0 AND age < 120),
  sex TEXT NOT NULL DEFAULT 'unspecified',
  height_cm REAL NOT NULL CHECK (height_cm > 0),
  weight_kg REAL NOT NULL CHECK (weight_kg > 0),
  target_weight_kg REAL,
  fitness_goal TEXT NOT NULL,
  activity_level TEXT NOT NULL,
  dietary_preference TEXT NOT NULL,
  allergies TEXT NOT NULL DEFAULT '',
  equipment TEXT NOT NULL DEFAULT '',
  workout_minutes INTEGER NOT NULL DEFAULT 30,
  sleep_target_min INTEGER NOT NULL DEFAULT 450,
  water_target_ml INTEGER NOT NULL DEFAULT 2000,
  step_goal INTEGER NOT NULL DEFAULT 8000,
  calorie_target REAL,
  protein_target_g REAL NOT NULL DEFAULT 60,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  mode TEXT NOT NULL DEFAULT 'demo' CHECK (mode IN ('demo', 'personal')),
  onboarded INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS food_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT '',
  serving_label TEXT NOT NULL,
  serving_grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  fiber_g REAL NOT NULL DEFAULT 0,
  sugar_g REAL NOT NULL DEFAULT 0,
  sodium_mg REAL NOT NULL DEFAULT 0,
  source TEXT NOT NULL,
  is_custom INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS food_logs (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  meal TEXT NOT NULL CHECK (meal IN ('breakfast', 'lunch', 'dinner', 'snack')),
  food_id TEXT,
  food_name TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  serving_label TEXT NOT NULL,
  grams REAL NOT NULL,
  calories REAL NOT NULL,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  fiber_g REAL NOT NULL DEFAULT 0,
  sugar_g REAL NOT NULL DEFAULT 0,
  sodium_mg REAL NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_food_logs_date ON food_logs(date);
CREATE INDEX IF NOT EXISTS idx_food_logs_meal ON food_logs(date, meal);

CREATE TABLE IF NOT EXISTS water_logs (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  amount_ml INTEGER NOT NULL CHECK (amount_ml > 0),
  source TEXT NOT NULL DEFAULT 'manual',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_water_logs_date ON water_logs(date);

CREATE TABLE IF NOT EXISTS health_records (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  value REAL NOT NULL,
  unit TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  source_label TEXT NOT NULL DEFAULT 'Manual log',
  source_app TEXT,
  source_device TEXT,
  external_id TEXT,
  recorded_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  metadata_json TEXT
);
CREATE INDEX IF NOT EXISTS idx_health_records_date_type ON health_records(date, type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_health_records_external ON health_records(external_id) WHERE external_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS sleep_sessions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  bedtime TEXT NOT NULL,
  wake_time TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min >= 0 AND duration_min <= 1440),
  deep_min INTEGER NOT NULL DEFAULT 0,
  rem_min INTEGER NOT NULL DEFAULT 0,
  light_min INTEGER NOT NULL DEFAULT 0,
  awake_min INTEGER NOT NULL DEFAULT 0,
  quality INTEGER NOT NULL DEFAULT 3 CHECK (quality BETWEEN 1 AND 5),
  notes TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sleep_date ON sleep_sessions(date);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  calories REAL NOT NULL DEFAULT 0,
  exercises_json TEXT NOT NULL DEFAULT '[]',
  completed INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'manual',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_workouts_date ON workout_sessions(date);

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '✅',
  target_per_week INTEGER NOT NULL DEFAULT 5 CHECK (target_per_week BETWEEN 1 AND 7),
  color TEXT NOT NULL DEFAULT 'emerald',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habit_logs (
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (habit_id, date)
);
CREATE INDEX IF NOT EXISTS idx_habit_logs_date ON habit_logs(date);

CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  target_value REAL NOT NULL,
  current_value REAL NOT NULL DEFAULT 0,
  unit TEXT NOT NULL,
  deadline TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  model TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  imported_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
`;

function migrate(db: DatabaseSync): void {
  db.exec(SCHEMA);
  const seeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded'").get() as { value?: string } | undefined;
  if (!seeded) {
    db.exec("BEGIN");
    try {
      seedDemoWorkspace(db);
      db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', ?)").run(new Date().toISOString());
      db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '1')").run();
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

export function getDb(): DatabaseSync {
  const dbPath = getDbPath();
  if (globalThis.__kavinHealthDb && globalThis.__kavinHealthDbPath === dbPath) {
    return globalThis.__kavinHealthDb;
  }
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  migrate(db);
  if (dbPath !== ":memory:") {
    globalThis.__kavinHealthDb = db;
    globalThis.__kavinHealthDbPath = dbPath;
  }
  return db;
}

export function resetDatabaseFile(): void {
  if (globalThis.__kavinHealthDb) {
    try {
      globalThis.__kavinHealthDb.close();
    } catch {
      // ignore
    }
  }
  globalThis.__kavinHealthDb = undefined;
  globalThis.__kavinHealthDbPath = undefined;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export const PERSONAL_TABLES = [
  "habit_logs",
  "habits",
  "food_logs",
  "water_logs",
  "health_records",
  "sleep_sessions",
  "workout_sessions",
  "goals",
  "ai_messages",
  "sync_logs",
] as const;
