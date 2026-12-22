export interface DatabasePathEnvironment {
  healthDbPath?: string;
  vercel?: string;
  nodeEnv?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  allowedUserId?: string;
  cwd: string;
}

/**
 * SQLite on Vercel's function filesystem is ephemeral and cannot be the source
 * of truth for personal health data. Fail closed instead of silently losing it.
 */
export function resolveDatabasePath(env: DatabasePathEnvironment): string {
  if (env.nodeEnv === "production") {
    if (env.vercel) {
      throw new Error("Production deployment is blocked: SQLite on Vercel is ephemeral.");
    }
    if (!env.healthDbPath) {
      throw new Error("Production deployment is blocked: set HEALTH_DB_PATH to a durable persistent volume.");
    }
    if (!env.supabaseUrl || !env.supabaseAnonKey || !env.allowedUserId) {
      throw new Error("Production deployment is blocked: configure Supabase Auth and APP_ALLOWED_USER_ID.");
    }
  }

  if (env.healthDbPath) return env.healthDbPath;
  if (env.vercel) return "/tmp/kavin-health.db";
  return path.join(env.cwd, ".data", "health.db");
}
import path from "node:path";

