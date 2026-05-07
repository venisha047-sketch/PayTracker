"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Mode = "signin" | "signup";
type AuthMethod = "password" | "magic";
type Screen = "form" | "check-email" | "confirm-signup" | "forgot-password" | "reset-sent";

export default function AuthPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<Mode>("signin");
  const [authMethod, setAuthMethod] = useState<AuthMethod>("password");
  const [screen, setScreen] = useState<Screen>("form");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [stayLoggedIn, setStayLoggedIn] = useState(true);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");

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
        setScreen("check-email");

      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;

        // If session exists → email confirmation is OFF → go straight to dashboard
        if (data.session) {
          if (data.user) {
            await supabase.from("profiles").upsert({
              id: data.user.id,
              email,
              business_name: businessName || "",
            });
            await seedSampleData(data.user.id);
          }
          router.push("/dashboard");
          router.refresh();
        } else {
          // Email confirmation is ON → show check-email screen
          setScreen("confirm-signup");
        }

      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        // Store stay-logged-in preference so app shell can act on it
        localStorage.setItem("paytrack_stay_logged_in", stayLoggedIn ? "1" : "0");
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      // Make Supabase errors friendlier
      if (msg.includes("Invalid login credentials")) {
        setError("Wrong email or password. Please try again.");
      } else if (msg.includes("User already registered")) {
        setError("An account with this email already exists. Sign in instead.");
      } else if (msg.includes("Password should be at least")) {
        setError("Password must be at least 6 characters.");
      } else if (msg.toLowerCase().includes("email rate limit") || msg.toLowerCase().includes("rate limit")) {
        setError("Too many emails sent. Please wait a few minutes before trying again.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function seedSampleData(userId: string) {
    try {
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
    } catch {
      // Non-critical — don't block registration if seeding fails
    }
  }

  function switchMode(m: Mode) {
    setMode(m);
    setError("");
    setEmail("");
    setPassword("");
    setBusinessName("");
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setResetError("");
    setResetLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/auth/reset`,
    });
    setResetLoading(false);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("rate limit") || msg.includes("email rate")) {
        setResetError("Too many emails sent. Please wait a few minutes and try again.");
      } else {
        setResetError(error.message);
      }
      return;
    }
    setScreen("reset-sent");
  }

  // ── Forgot password screen ──
  if (screen === "forgot-password") {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <button onClick={() => { setScreen("form"); setResetError(""); setResetEmail(""); }}
            className="flex items-center gap-1 text-on-surface-variant text-sm mb-8 hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Back to sign in
          </button>
          <div className="w-16 h-16 bg-primary-fixed rounded-full flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-primary text-3xl">lock_reset</span>
          </div>
          <h2 className="font-headline text-3xl text-on-surface mb-2">Reset password</h2>
          <p className="text-on-surface-variant text-sm leading-relaxed mb-8">
            Enter the email you signed up with and we&apos;ll send a reset link.
          </p>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-on-surface-variant block mb-1.5">Email address</label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">mail</span>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full bg-surface-container-low rounded-xl pl-10 pr-4 py-3.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/40 transition-all"
                />
              </div>
            </div>
            {resetError && (
              <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl flex items-start gap-2.5">
                <span className="material-symbols-outlined text-error text-sm mt-0.5">error</span>
                <p className="text-sm">{resetError}</p>
              </div>
            )}
            <button type="submit" disabled={resetLoading}
              className="w-full bg-primary text-on-primary py-4 rounded-2xl font-semibold text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60">
              {resetLoading ? "Sending..." : "Send reset link"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // ── Reset link sent screen ──
  if (screen === "reset-sent") {
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <div className="w-20 h-20 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-8">
            <span className="material-symbols-outlined text-primary text-4xl">mark_email_read</span>
          </div>
          <h2 className="font-headline text-3xl text-on-surface mb-3">Check your inbox</h2>
          <p className="text-on-surface-variant text-sm leading-relaxed mb-2">We sent a password reset link to</p>
          <p className="font-bold text-on-surface text-sm mb-6">{resetEmail}</p>
          <p className="text-on-surface-variant text-xs leading-relaxed mb-8">
            Click the link in that email to set a new password. Check your spam folder if it does not arrive.
          </p>
          <button onClick={() => { setScreen("form"); setResetEmail(""); }}
            className="w-full bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 transition-all">
            Back to sign in
          </button>
        </div>
      </main>
    );
  }

  // ── Check email screen (magic link or signup confirmation) ──
  if (screen === "check-email" || screen === "confirm-signup") {
    const isConfirm = screen === "confirm-signup";
    return (
      <main className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <div className="w-20 h-20 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-8">
            <span className="material-symbols-outlined text-primary text-4xl">
              {isConfirm ? "mark_email_unread" : "magic_button"}
            </span>
          </div>
          <h2 className="font-headline text-3xl text-on-surface mb-3">
            {isConfirm ? "Confirm your email" : "Check your inbox"}
          </h2>
          <p className="text-on-surface-variant text-sm leading-relaxed mb-2">
            {isConfirm
              ? "We sent a confirmation link to"
              : "We sent a magic sign-in link to"}
          </p>
          <p className="font-bold text-on-surface text-sm mb-6">{email}</p>
          <p className="text-on-surface-variant text-xs leading-relaxed mb-8">
            {isConfirm
              ? "Click the link in that email to activate your account and sign in."
              : "Click the link to sign in instantly. No password needed."}
          </p>
          <div className="space-y-3">
            <button
              onClick={() => { setScreen("form"); setError(""); }}
              className="w-full bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 transition-all"
            >
              Back to sign in
            </button>
            <p className="text-xs text-on-surface-variant">
              Didn&apos;t get it? Check your spam folder.
            </p>
          </div>
        </div>
      </main>
    );
  }

  // ── Main auth form ──
  return (
    <main className="min-h-screen flex">

      {/* ── Left branding panel (desktop only) ── */}
      <div className="hidden lg:flex lg:w-[45%] bg-primary flex-col justify-between p-16 relative overflow-hidden">
        {/* Decorative circles */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-white/5" />

        <h1 className="font-headline text-4xl text-on-primary relative z-10">The Ledger</h1>

        <div className="relative z-10">
          <p className="font-headline text-5xl text-on-primary leading-[1.15] mb-6">
            Know who owes you.<br />Know when it&apos;s due.
          </p>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="flex-1 bg-surface flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md">

          {/* Mobile logo */}
          <div className="lg:hidden mb-10 text-center">
            <h1 className="font-headline text-4xl text-primary mb-1">PayTrack</h1>
            <p className="text-on-surface-variant text-sm">Every payment. Every client. Always clear.</p>
          </div>

          {/* Mode tabs */}
          <div className="flex bg-surface-container-low rounded-2xl p-1 mb-8">
            {(["signin", "signup"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  mode === m
                    ? "bg-surface-container-lowest text-on-surface shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h2 className="font-headline text-3xl text-on-surface">
              {mode === "signin" ? "Welcome back" : "Get started free"}
            </h2>
            <p className="text-on-surface-variant text-sm mt-1.5">
              {mode === "signin"
                ? "Sign in to access your payment dashboard."
                : "Create your account and start tracking in minutes."}
            </p>
          </div>

          {/* Auth method pills */}
          <div className="flex gap-2 mb-6">
            {(["password", "magic"] as AuthMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setAuthMethod(m)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
                  authMethod === m
                    ? "bg-primary text-on-primary border-primary"
                    : "border-outline-variant text-on-surface-variant hover:border-primary/40"
                }`}
              >
                <span className="material-symbols-outlined text-sm">
                  {m === "password" ? "lock" : "magic_button"}
                </span>
                {m === "password" ? "Password" : "Magic link"}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <div className="group">
                <label className="text-xs font-medium text-on-surface-variant block mb-1.5">
                  Business / Studio name
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">business</span>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Studio Minimal, Freelance Atelier"
                    className="w-full bg-surface-container-low rounded-xl pl-10 pr-4 py-3.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/40 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-on-surface-variant block mb-1.5">Email address</label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-surface-container-low rounded-xl pl-10 pr-4 py-3.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/40 transition-all"
                  required
                  autoComplete="email"
                />
              </div>
            </div>

            {authMethod === "password" && (
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-xs font-medium text-on-surface-variant">Password</label>
                  {mode === "signin" ? (
                    <button type="button" onClick={() => { setScreen("forgot-password"); setResetEmail(email); }}
                      className="text-xs text-primary hover:underline underline-offset-2">
                      Forgot password?
                    </button>
                  ) : (
                    <span className="text-xs text-on-surface-variant/60">Min. 6 characters</span>
                  )}
                </div>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-lg">lock</span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "signup" ? "Create a password (min. 6 chars)" : "Your password"}
                    className="w-full bg-surface-container-low rounded-xl pl-10 pr-12 py-3.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/40 transition-all"
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showPassword ? "visibility_off" : "visibility"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {authMethod === "magic" && (
              <div className="bg-surface-container-low rounded-xl px-4 py-3 flex items-start gap-3">
                <span className="material-symbols-outlined text-primary text-lg mt-0.5">info</span>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  We&apos;ll email you a one-time sign-in link. No password needed.
                </p>
              </div>
            )}

            {/* Stay logged in — only on sign-in with password */}
            {mode === "signin" && authMethod === "password" && (
              <button
                type="button"
                onClick={() => setStayLoggedIn((v) => !v)}
                className="flex items-center gap-3 w-full group"
              >
                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                  stayLoggedIn ? "bg-primary border-primary" : "border-outline-variant group-hover:border-primary/50"
                }`}>
                  {stayLoggedIn && <span className="material-symbols-outlined text-on-primary text-sm" style={{ fontVariationSettings: "'FILL' 1, 'wght' 700" }}>check</span>}
                </div>
                <span className="text-sm text-on-surface-variant group-hover:text-on-surface transition-colors">Stay logged in</span>
              </button>
            )}

            {error && (
              <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl flex items-start gap-2.5">
                <span className="material-symbols-outlined text-error text-sm mt-0.5">error</span>
                <p className="text-sm leading-relaxed">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-on-primary py-4 rounded-2xl font-semibold text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-on-primary" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  {mode === "signup" ? "Creating account..." : "Signing in..."}
                </>
              ) : authMethod === "magic" ? (
                "Send magic link →"
              ) : mode === "signin" ? (
                "Sign in →"
              ) : (
                "Create my account →"
              )}
            </button>
          </form>

          {/* Footer note */}
          {mode === "signup" && (
            <p className="text-center text-xs text-on-surface-variant mt-5 leading-relaxed">
              Your account comes with 3 sample clients so your dashboard isn&apos;t empty on day one.
              Remove them anytime from Settings.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
