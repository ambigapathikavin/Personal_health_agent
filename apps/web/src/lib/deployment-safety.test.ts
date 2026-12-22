import { describe, expect, it } from "vitest";
import path from "node:path";
import { resolveDatabasePath } from "./deployment-safety";

describe("production database deployment guard", () => {
  it("blocks production Vercel because function-local SQLite is ephemeral", () => {
    expect(() =>
      resolveDatabasePath({
        vercel: "1",
        nodeEnv: "production",
        healthDbPath: "C:\\data\\health.db",
        supabaseUrl: "https://example.supabase.co",
        supabaseAnonKey: "public-anon-key",
        allowedUserId: "user-1",
        cwd: "C:\\app",
      }),
    ).toThrow(/SQLite on Vercel is ephemeral/);
  });

  it("blocks production without a durable data path and auth configuration", () => {
    expect(() => resolveDatabasePath({ nodeEnv: "production", cwd: "C:\\app" })).toThrow(/HEALTH_DB_PATH/);
    expect(() =>
      resolveDatabasePath({
        nodeEnv: "production",
        healthDbPath: "C:\\data\\health.db",
        cwd: "C:\\app",
      }),
    ).toThrow(/Supabase Auth and APP_ALLOWED_USER_ID/);
  });

  it("keeps local development on the existing SQLite file", () => {
    expect(
      resolveDatabasePath({
        nodeEnv: "development",
        cwd: "C:\\app",
      }),
    ).toBe(path.join("C:\\app", ".data", "health.db"));
  });

  it("uses an explicitly configured local database path outside Vercel production", () => {
    expect(
      resolveDatabasePath({
        healthDbPath: "D:\\health\\health.db",
        nodeEnv: "development",
        cwd: "C:\\app",
      }),
    ).toBe("D:\\health\\health.db");
  });
});
