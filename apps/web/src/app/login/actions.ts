"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient, hasSupabaseAuthConfig } from "@/lib/supabase/server";

const emailSchema = z.string().trim().email().max(254);

export async function sendSignInLink(formData: FormData): Promise<void> {
  if (!hasSupabaseAuthConfig()) {
    redirect("/login?error=not-configured");
  }
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) redirect("/login?error=invalid-email");

  const supabase = await createSupabaseServerClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!origin) redirect("/login?error=not-configured");

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${origin.replace(/\/$/, "")}/auth/callback` },
  });
  if (error) redirect("/login?error=send-failed");
  redirect("/login?sent=1");
}

export async function signOut(): Promise<void> {
  if (hasSupabaseAuthConfig()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
