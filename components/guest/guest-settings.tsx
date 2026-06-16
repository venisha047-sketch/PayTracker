"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { clearGuestSampleData, readGuestLedger, writeGuestLedger, type GuestLedger } from "@/lib/guest-ledger";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY"];

export function GuestSettings() {
  const { theme, toggle } = useTheme();
  const [ledger, setLedger] = useState<GuestLedger | null>(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    setLedger(readGuestLedger());
  }, []);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 3000);
  }

  function updateProfile(nextProfile: GuestLedger["profile"]) {
    if (!ledger) return;
    const nextLedger = { ...ledger, profile: nextProfile };
    writeGuestLedger(nextLedger);
    setLedger(nextLedger);
    showToast("Guest settings saved.");
  }

  function clearSamples() {
    if (!confirm("Remove all sample clients and their payments from this browser?")) return;
    clearGuestSampleData();
    setLedger(readGuestLedger());
    showToast("Sample data removed.");
  }

  if (!ledger) {
    return <div className="px-6 md:px-12 py-8 text-on-surface-variant">Loading settings...</div>;
  }

  const exportHref = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(ledger, null, 2))}`;

  return (
    <div className="px-6 md:px-12 py-8 max-w-2xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Settings</h3>
      <p className="text-on-surface-variant text-sm mb-8">Manage this browser&apos;s guest ledger.</p>

      <div className="space-y-4">
        <div className="bg-primary-container p-6 rounded-2xl">
          <h4 className="font-bold text-sm text-on-primary-container mb-1">Save your ledger</h4>
          <p className="text-xs text-on-primary-container/75 mb-4">
            Guest data stays in this browser. Create an account to save it to Supabase and sync across devices.
          </p>
          <Link
            href="/auth"
            className="inline-flex bg-primary text-on-primary px-4 py-2.5 rounded-xl text-sm font-semibold hover:opacity-90 transition-all"
          >
            Save to cloud
          </Link>
        </div>

        <div className="bg-surface-container-lowest p-6 rounded-2xl space-y-4">
          <h4 className="font-bold text-sm text-on-surface">Guest profile</h4>
          <div>
            <label className="text-xs text-on-surface-variant block mb-1.5">Business name</label>
            <input
              type="text"
              value={ledger.profile.business_name}
              onChange={(event) => updateProfile({ ...ledger.profile, business_name: event.target.value })}
              className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <div>
            <label className="text-xs text-on-surface-variant block mb-1.5">Currency</label>
            <select
              value={ledger.profile.currency}
              onChange={(event) => updateProfile({ ...ledger.profile, currency: event.target.value })}
              className="w-full bg-surface-container-low rounded-xl px-4 py-2.5 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            >
              {CURRENCIES.map((currency) => (
                <option key={currency} value={currency}>{currency}</option>
              ))}
            </select>
          </div>
        </div>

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

        <div className="bg-surface-container-lowest p-6 rounded-2xl">
          <h4 className="font-bold text-sm text-on-surface mb-1">Local data</h4>
          <p className="text-xs text-on-surface-variant mb-4">
            Export a JSON backup or clear sample clients from this browser.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={exportHref}
              download="paytrack-guest-ledger.json"
              className="text-sm font-medium text-on-surface-variant border border-outline-variant px-4 py-2.5 rounded-xl hover:bg-surface-container-low transition-all"
            >
              Export JSON
            </a>
            <button
              onClick={clearSamples}
              className="text-sm font-medium text-error bg-error-container px-4 py-2.5 rounded-xl hover:opacity-80 transition-all"
            >
              Clear sample data
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-28 md:bottom-8 left-1/2 -translate-x-1/2 bg-primary text-on-primary px-6 py-3 rounded-full text-sm font-medium shadow-lg z-50 whitespace-nowrap">
          {toast}
        </div>
      )}
    </div>
  );
}
