"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { LogPaymentModal } from "@/components/payments/log-payment-modal";
import { archiveGuestClient } from "@/lib/guest-ledger";

export function ClientActions({
  clientId,
  currency,
  balance,
}: {
  clientId: string;
  currency: string;
  balance: number;
}) {
  const router = useRouter();
  const [logOpen, setLogOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  async function archive() {
    if (!confirm("Archive this client? They won't appear in your active list.")) return;
    setArchiving(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        archiveGuestClient(clientId);
        router.push("/clients");
        return;
      }
      const { error } = await supabase.from("clients").update({ archived: true }).eq("id", clientId);
      if (error) throw error;
      router.push("/clients");
    } catch {
      alert("Failed to archive client. Please try again.");
      setArchiving(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-3">
      {balance > 0 && (
        <button
          onClick={() => setLogOpen(true)}
          className="flex items-center gap-2 bg-primary text-on-primary py-2.5 px-5 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          Log payment
        </button>
      )}
      <Link
        href={`/clients/${clientId}/edit`}
        className="flex items-center gap-2 bg-surface-container-low text-on-surface py-2.5 px-5 rounded-2xl font-medium text-sm hover:bg-surface-container transition-all"
      >
        <span className="material-symbols-outlined text-sm">edit</span>
        Edit
      </Link>
      <button
        onClick={archive}
        disabled={archiving}
        className="flex items-center gap-2 text-on-surface-variant py-2.5 px-5 rounded-2xl font-medium text-sm border border-outline-variant/30 hover:bg-surface-container-low transition-all disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-sm">archive</span>
        Archive
      </button>
      {logOpen && (
        <LogPaymentModal
          currency={currency}
          prefilledClientId={clientId}
          onClose={() => setLogOpen(false)}
          onSuccess={() => { setLogOpen(false); router.refresh(); }}
        />
      )}
    </div>
  );
}
