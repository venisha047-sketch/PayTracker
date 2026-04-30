"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function AuthPage() {
  const router = useRouter();
  const supabase = createClient();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [authMethod, setAuthMethod] = useState<"password" | "magic">("password");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (authMethod === "magic") {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        setMagicSent(true);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data.user) {
          await supabase.from("profiles").upsert({
            id: data.user.id,
            email,
            business_name: businessName,
          });
          await seedSampleData(data.user.id);
          router.push("/dashboard");
          router.refresh();
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function seedSampleData(userId: string) {
    const { SAMPLE_CLIENTS, SAMPLE_PAYMENTS } = await import("@/lib/utils");
    const clientsToInsert = SAMPLE_CLIENTS.map((c) => ({ ...c, user_id: userId }));
    const { data: insertedClients } = await supabase
      .from("clients")
      .insert(clientsToInsert)
      .select("id");

    if (!insertedClients) return;
    const paymentsToInsert = SAMPLE_PAYMENTS.map((p) => ({
      client_id: insertedClients[p.clientIndex]?.id,
      user_id: userId,
      amount: p.amount,
      paid_on: p.paid_on,
      method: p.method,
      note: p.note,
    })).filter((p) => p.client_id);

    await supabase.from("payments").insert(paymentsToInsert);
  }

  if (magicSent) {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-6">
            <span className="material-symbols-outlined text-primary text-3xl">mark_email_read</span>
          </div>
          <h2 className="font-headline text-2xl text-on-surface mb-3">Check your inbox</h2>
          <p className="text-on-surface-variant text-sm leading-relaxed">
            We sent a magic link to <strong>{email}</strong>. Click it to sign in — no password needed.
          </p>
          <button
            onClick={() => { setMagicSent(false); setAuthMethod("password"); }}
            className="mt-6 text-primary text-sm font-medium hover:underline"
          >
            Use password instead
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-surface flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary flex-col justify-between p-16">
        <h1 className="font-headline text-4xl text-on-primary">The Ledger</h1>
        <div>
          <p className="font-headline text-5xl text-on-primary leading-tight mb-6">
            Know who owes you.<br />Know when it&apos;s due.
          </p>
          <p className="text-on-primary/70 text-lg">
            PayTrack gives freelancers and small businesses a calm, clear view of outstanding payments — nothing more.
          </p>
        </div>
        <p className="text-on-primary/40 text-sm">PayTrack v1</p>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-10">
            <h1 className="font-headline text-3xl text-primary mb-1 lg:hidden">PayTrack</h1>
            <h2 className="font-headline text-2xl text-on-surface">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="text-on-surface-variant text-sm mt-1">
              {mode === "signin" ? "Sign in to your ledger" : "Start tracking payments in minutes"}
            </p>
          </div>

          {/* Auth method toggle */}
          <div className="flex gap-2 mb-6 bg-surface-container-low rounded-2xl p-1">
            <button
              type="button"
              onClick={() => setAuthMethod("password")}
              className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                authMethod === "password"
                  ? "bg-surface-container-lowest text-on-surface shadow-sm"
                  : "text-on-surface-variant"
              }`}
            >
              Password
            </button>
            <button
              type="button"
              onClick={() => setAuthMethod("magic")}
              className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                authMethod === "magic"
                  ? "bg-surface-container-lowest text-on-surface shadow-sm"
                  : "text-on-surface-variant"
              }`}
            >
              Magic link
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && authMethod === "password" && (
              <div>
                <label className="text-xs text-on-surface-variant block mb-1.5">Business name</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Your studio or freelance name"
                  className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
                  required
                />
              </div>
            )}
            <div>
              <label className="text-xs text-on-surface-variant block mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
                required
              />
            </div>
            {authMethod === "password" && (
              <div>
                <label className="text-xs text-on-surface-variant block mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "Min. 6 characters" : "Your password"}
                  className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
                  required
                  minLength={6}
                />
              </div>
            )}
            {error && (
              <p className="text-error text-sm bg-error-container px-4 py-3 rounded-xl">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary py-3.5 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60 mt-2"
            >
              {loading
                ? "..."
                : authMethod === "magic"
                ? "Send magic link"
                : mode === "signin"
                ? "Sign in"
                : "Create account"}
            </button>
          </form>

          <p className="text-center text-sm text-on-surface-variant mt-6">
            {mode === "signin" ? "No account yet? " : "Already have an account? "}
            <button
              onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}
              className="text-primary font-medium hover:underline"
            >
              {mode === "signin" ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
