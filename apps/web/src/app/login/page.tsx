import { redirect } from "next/navigation";
import { createSupabaseServerClient, hasSupabaseAuthConfig } from "@/lib/supabase/server";
import { sendSignInLink } from "./actions";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; sent?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const query = await searchParams;
  if (hasSupabaseAuthConfig()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (data.user && (!process.env.APP_ALLOWED_USER_ID || data.user.id === process.env.APP_ALLOWED_USER_ID)) {
      redirect("/");
    }
  }

  const error =
    query.error === "invalid-email"
      ? "Enter a valid email address."
      : query.error === "send-failed"
        ? "The sign-in link could not be sent. Try again later."
        : query.error === "not-configured"
          ? "Sign-in is unavailable because the production auth service is not configured."
          : null;

  return (
    <main className="min-h-screen bg-[#090b10] px-5 py-16 text-[#e8eee9]">
      <section className="mx-auto max-w-md rounded-3xl border border-white/10 bg-white/[0.035] p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Kavin Life OS</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Sign in privately</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          We’ll email you a one-time sign-in link. Your health workspace is available only after authentication.
        </p>
        {query.sent === "1" ? (
          <p role="status" className="mt-6 rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-4 text-sm text-emerald-200">
            If the address is allowed, a sign-in link is on its way.
          </p>
        ) : (
          <form action={sendSignInLink} className="mt-7 space-y-4">
            <label className="block text-sm text-slate-300" htmlFor="email">Email address</label>
            <input
              autoComplete="email"
              className="w-full rounded-xl border border-white/10 bg-[#10151b] px-4 py-3 text-sm outline-none focus:border-emerald-300/60"
              id="email"
              maxLength={254}
              name="email"
              required
              type="email"
            />
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            {!hasSupabaseAuthConfig() && (
              <p className="text-xs leading-5 text-amber-200/80">
                Auth is not configured in this local environment. The existing local workspace remains available.
              </p>
            )}
            <button className="w-full rounded-xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-[#08110d] hover:bg-emerald-200" type="submit">
              Email me a sign-in link
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
