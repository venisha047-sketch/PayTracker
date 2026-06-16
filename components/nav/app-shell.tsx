"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogPaymentModal } from "@/components/payments/log-payment-modal";
import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { GuestDataSync } from "@/components/guest/guest-data-sync";

const NAV_ITEMS = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/clients", icon: "group", label: "Clients" },
  { href: "/summary", icon: "account_balance_wallet", label: "Summary" },
  { href: "/settings", icon: "settings", label: "Settings" },
];

export function AppShell({
  children,
  businessName,
  currency,
  isGuest = false,
}: {
  children: React.ReactNode;
  businessName: string;
  currency: string;
  isGuest?: boolean;
}) {
  const pathname = usePathname();
  const [logModalOpen, setLogModalOpen] = useState(false);

  // Sign out on tab/browser close if "stay logged in" was not checked
  useEffect(() => {
    const stay = localStorage.getItem("paytrack_stay_logged_in");
    if (stay === "0") {
      const handleUnload = () => {
        // Use sendBeacon so the request fires before the page unloads
        // (async signOut won't complete in a beforeunload handler)
        const supabase = createClient();
        supabase.auth.signOut().catch(() => {});
        navigator.sendBeacon("/api/signout");
      };
      window.addEventListener("pagehide", handleUnload);
      return () => window.removeEventListener("pagehide", handleUnload);
    }
  }, []);

  const currentNav = NAV_ITEMS.find((n) => pathname.startsWith(n.href));
  const pageTitle = currentNav?.label || "Dashboard";

  return (
    <div className="min-h-screen bg-surface text-on-surface flex">
      <GuestDataSync enabled={!isGuest} />

      {/* Sidebar — desktop */}
      <aside className="hidden md:flex flex-col h-screen w-72 sticky top-0 overflow-y-auto bg-surface-container-low py-10 z-40">
        <div className="px-8">
          <h1 className="font-headline text-3xl text-primary mb-8">The Ledger</h1>
          <div className="flex items-center gap-3 p-3 mb-10 rounded-2xl bg-surface-container-lowest shadow-sm">
            <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary font-bold text-sm">
              {businessName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface truncate max-w-[140px]">{businessName}</p>
              <p className="text-[10px] text-on-surface-variant tracking-widest uppercase">
                {isGuest ? "Guest Mode" : "My Account"}
              </p>
            </div>
          </div>
          {isGuest && (
            <Link
              href="/auth"
              className="block mb-8 rounded-2xl bg-primary text-on-primary px-4 py-3 text-sm font-semibold text-center hover:opacity-90 transition-all"
            >
              Save to cloud
            </Link>
          )}
        </div>
        <nav className="flex flex-col flex-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 py-3 px-8 transition-all duration-200 text-sm tracking-wide",
                  active
                    ? "text-primary font-bold border-l-2 border-primary bg-surface-container-lowest/50 translate-x-1"
                    : "text-on-surface/50 hover:text-primary"
                )}
              >
                <span className="material-symbols-outlined">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-8 mt-auto">
          <button
            onClick={() => setLogModalOpen(true)}
            className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary py-3 px-6 rounded-2xl font-medium text-sm flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-sm">add</span>
            Log Payment
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
        {/* Top bar */}
        <header className="sticky top-0 z-50 glass-nav bg-surface/70 dark:bg-surface/80 w-full flex justify-between items-center px-6 md:px-12 py-4 border-b border-outline-variant/10">
          <div>
            <span className="font-headline text-2xl text-primary md:hidden">PayTrack</span>
            <h2 className="hidden md:block font-headline text-3xl text-primary">{pageTitle}</h2>
            <p className="text-on-surface-variant text-xs md:text-sm tracking-wide mt-0.5">
              {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })} Overview
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isGuest && (
              <Link
                href="/auth"
                className="hidden sm:flex items-center gap-2 rounded-2xl bg-primary text-on-primary px-4 py-2.5 text-sm font-semibold hover:opacity-90 transition-all"
              >
                <span className="material-symbols-outlined text-sm">cloud_upload</span>
                Save to cloud
              </Link>
            )}
            <Link href="/settings" className="p-1 rounded-full hover:bg-surface-container-low transition-colors">
              <span className="material-symbols-outlined text-on-surface text-3xl">account_circle</span>
            </Link>
          </div>
        </header>

        {children}
      </main>

      {/* FAB — mobile */}
      <button
        onClick={() => setLogModalOpen(true)}
        className="md:hidden fixed bottom-24 right-6 w-14 h-14 bg-primary text-on-primary rounded-2xl shadow-2xl flex items-center justify-center z-50 active:scale-90 transition-transform"
        aria-label="Log payment"
      >
        <span className="material-symbols-outlined">add</span>
      </button>

      {/* Bottom nav — mobile */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 glass-nav bg-surface/80 flex justify-around items-center py-3 px-2 z-40 border-t border-outline-variant/10">
        {NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 transition-colors",
                active ? "text-primary font-bold" : "text-on-surface/50"
              )}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              <span className="text-[10px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {logModalOpen && (
        <LogPaymentModal
          currency={currency}
          onClose={() => setLogModalOpen(false)}
          onSuccess={() => { setLogModalOpen(false); window.location.href = window.location.href; }}
        />
      )}
    </div>
  );
}
