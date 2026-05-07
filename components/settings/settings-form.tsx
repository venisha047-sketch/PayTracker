"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/theme-provider";

export function SettingsForm({
  email,
  businessName,
  currency,
  userId,
}: {
  email: string;
  businessName: string;
  currency: string;
  userId: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const { theme, toggle } = useTheme();

  const [form, setForm] = useState({ businessName, currency });
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [clearingData, setClearingData] = useState(false);

  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ business_name: form.businessName, currency: form.currency })
      .eq("id", userId);
    setSaving(false);
    if (error) showToast("Failed to save. Please try again.");
    else { showToast("Settings saved!"); router.refresh(); }
  }

  async function clearSampleData() {
    if (!confirm("Remove all 3 sample clients and their payments? This cannot be undone.")) return;
    setClearingData(true);
    await supabase.from("clients").delete().eq("user_id", userId).eq("is_sample", true);
    setClearingData(false);
    showToast("Sample data removed.");
    router.refresh();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    if (pwForm.next.length < 6) { setPwError("New password must be at least 6 characters."); return; }
    if (pwForm.next !== pwForm.confirm) { setPwError("Passwords do not match."); return; }
    setPwSaving(true);
    // Re-authenticate with current password first
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: pwForm.current });
    if (signInError) { setPwError("Current password is incorrect."); setPwSaving(false); return; }
    const { error } = await supabase.auth.updateUser({ password: pwForm.next });
    setPwSaving(false);
    if (error) { setPwError(error.message); return; }
    setPwForm({ current: "", next: "", confirm: "" });
    showToast("Password updated successfully!");
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/auth");
  }

  return (
    <div className="space-y-4">
      {/* Profile */}
      <form onSubmit={saveProfile} className="bg-surface-container-lowest p-6 rounded-2xl space-y-4">
        <h4 className="font-bold text-sm text-on-surface">Profile</h4>
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            disabled
            className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface-variant outline-none cursor-not-allowed"
          />
        </div>
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Business name</label>
          <input
            type="text"
            value={form.businessName}
            onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
            className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Currency</label>
          <select
            value={form.currency}
            onChange={(e) => setForm((p) => ({ ...p, currency: e.target.value }))}
            className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
          >
            {["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </form>

      {/* Appearance */}
      <div className="bg-surface-container-lowest p-6 rounded-2xl">
        <h4 className="font-bold text-sm text-on-surface mb-4">Appearance</h4>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-on-surface">Dark mode</p>
            <p className="text-xs text-on-surface-variant mt-0.5">Currently: {theme === "dark" ? "Dark" : "Light"}</p>
          </div>
          <button
            onClick={toggle}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              theme === "dark" ? "bg-primary" : "bg-surface-container-high"
            }`}
          >
            <div
              className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                theme === "dark" ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Sample data */}
      <div className="bg-surface-container-lowest p-6 rounded-2xl">
        <h4 className="font-bold text-sm text-on-surface mb-1">Sample data</h4>
        <p className="text-xs text-on-surface-variant mb-4">
          Your account was seeded with 3 sample clients so the dashboard wasn&apos;t empty on first load. Remove them whenever you&apos;re ready.
        </p>
        <button
          onClick={clearSampleData}
          disabled={clearingData}
          className="text-sm font-medium text-error bg-error-container px-4 py-2.5 rounded-xl hover:opacity-80 transition-all disabled:opacity-50"
        >
          {clearingData ? "Removing..." : "Clear sample data"}
        </button>
      </div>

      {/* Change password */}
      <form onSubmit={changePassword} className="bg-surface-container-lowest p-6 rounded-2xl space-y-4">
        <div>
          <h4 className="font-bold text-sm text-on-surface mb-0.5">Change password</h4>
          <p className="text-xs text-on-surface-variant">Enter your current password, then choose a new one.</p>
        </div>

        {/* Current password */}
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Current password</label>
          <div className="relative">
            <input
              type={showCurrent ? "text" : "password"}
              value={pwForm.current}
              onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
              placeholder="Your current password"
              required
              className="w-full bg-surface-container-low rounded-xl px-4 pr-12 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button type="button" onClick={() => setShowCurrent((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface transition-colors">
              <span className="material-symbols-outlined text-lg">{showCurrent ? "visibility_off" : "visibility"}</span>
            </button>
          </div>
        </div>

        {/* New password */}
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">New password</label>
          <div className="relative">
            <input
              type={showNext ? "text" : "password"}
              value={pwForm.next}
              onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
              placeholder="Min. 6 characters"
              required
              minLength={6}
              className="w-full bg-surface-container-low rounded-xl px-4 pr-12 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button type="button" onClick={() => setShowNext((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface transition-colors">
              <span className="material-symbols-outlined text-lg">{showNext ? "visibility_off" : "visibility"}</span>
            </button>
          </div>
        </div>

        {/* Confirm new password */}
        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Confirm new password</label>
          <input
            type="password"
            value={pwForm.confirm}
            onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
            placeholder="Repeat new password"
            required
            className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        {pwError && (
          <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl flex items-start gap-2.5">
            <span className="material-symbols-outlined text-error text-sm mt-0.5">error</span>
            <p className="text-sm">{pwError}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={pwSaving}
          className="w-full bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
        >
          {pwSaving ? "Updating..." : "Update password"}
        </button>
      </form>

      {/* Sign out */}
      <div className="bg-surface-container-lowest p-6 rounded-2xl">
        <h4 className="font-bold text-sm text-on-surface mb-1">Account</h4>
        <p className="text-xs text-on-surface-variant mb-4">Signed in as {email}</p>
        <button
          onClick={signOut}
          className="text-sm font-medium text-on-surface-variant border border-outline-variant px-4 py-2.5 rounded-xl hover:bg-surface-container-low transition-all"
        >
          Sign out
        </button>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-28 md:bottom-8 left-1/2 -translate-x-1/2 bg-primary text-on-primary px-6 py-3 rounded-full text-sm font-medium shadow-lg z-50 whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
