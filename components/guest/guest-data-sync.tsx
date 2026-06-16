"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { hasGuestLedgerData, migrateGuestLedgerToSupabase } from "@/lib/guest-ledger";

export function GuestDataSync({ enabled }: { enabled: boolean }) {
  const [message, setMessage] = useState("");
  const hasRun = useRef(false);

  useEffect(() => {
    if (!enabled || hasRun.current || !hasGuestLedgerData()) return;

    hasRun.current = true;
    let cancelled = false;

    async function syncGuestData() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const result = await migrateGuestLedgerToSupabase(supabase, user.id);
        if (!cancelled && result.migrated) {
          setMessage("Guest ledger saved to your account.");
          window.setTimeout(() => {
            window.location.reload();
          }, 1200);
        }
      } catch {
        if (!cancelled) {
          setMessage("We could not save your guest ledger automatically. Try again from Settings.");
        }
      }
    }

    syncGuestData();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (!message) return null;

  return (
    <div className="fixed bottom-28 md:bottom-8 left-1/2 -translate-x-1/2 bg-primary text-on-primary px-6 py-3 rounded-full text-sm font-medium shadow-lg z-[100] whitespace-nowrap">
      {message}
    </div>
  );
}
