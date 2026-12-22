import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function hasSupabaseAuthConfig(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase Auth is not configured.");
  }

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(values) {
        for (const { name, value, options } of values) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}

/**
 * Fail closed in production. Local development may continue using its existing
 * single-user SQLite workspace until a Supabase project is configured.
 */
export async function requireAuthenticatedUser() {
  if (!hasSupabaseAuthConfig()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Production is blocked until Supabase Auth is configured.");
    }
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const allowedUserId = process.env.APP_ALLOWED_USER_ID;
  if (process.env.NODE_ENV === "production" && !allowedUserId) {
    throw new Error("Production is blocked until APP_ALLOWED_USER_ID is configured.");
  }
  if (allowedUserId && data.user.id !== allowedUserId) return null;
  return data.user;
}

export async function assertAuthorizedMutation(): Promise<void> {
  if (!hasSupabaseAuthConfig() && process.env.NODE_ENV !== "production") return;
  const user = await requireAuthenticatedUser();
  if (!user) throw new Error("Authentication required.");
}
