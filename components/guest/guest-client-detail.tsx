"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ClientActions } from "@/components/clients/client-actions";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCurrency, formatDate, getStatus } from "@/lib/utils";
import { getGuestClient } from "@/lib/guest-ledger";

export function GuestClientDetail({ clientId }: { clientId: string }) {
  const [client, setClient] = useState<ReturnType<typeof getGuestClient> | undefined>(undefined);

  useEffect(() => {
    const load = () => setClient(getGuestClient(clientId));
    load();
    window.addEventListener("paytrack:guest-ledger-updated", load);
    return () => window.removeEventListener("paytrack:guest-ledger-updated", load);
  }, [clientId]);

  const summary = useMemo(() => {
    if (!client) return null;
    const collected = client.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    const balance = Number(client.total_amount) - collected;
    const status = getStatus(Number(client.total_amount), collected, client.next_due_date);
    const progressPct = Math.min(100, (collected / Number(client.total_amount || 1)) * 100);
    return { balance, collected, progressPct, status };
  }, [client]);

  if (client === undefined) {
    return <div className="px-6 md:px-12 py-8 text-on-surface-variant">Loading client...</div>;
  }

  if (!client || !summary) {
    return (
      <div className="px-6 md:px-12 py-8 max-w-2xl">
        <Link href="/clients" className="text-primary text-sm font-medium hover:underline">
          Back to clients
        </Link>
        <div className="mt-8 rounded-3xl bg-surface-container-lowest p-10 text-center">
          <p className="font-bold text-on-surface mb-1">Client not found</p>
          <p className="text-sm text-on-surface-variant">This guest client may have been archived or removed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 md:px-12 py-8 max-w-4xl">
      <Link href="/clients" className="flex items-center gap-1 text-on-surface-variant text-sm mb-6 hover:text-primary transition-colors">
        <span className="material-symbols-outlined text-sm">arrow_back</span>
        All clients
      </Link>

      <div className="bg-surface-container-lowest rounded-3xl p-8 mb-6">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-secondary-container rounded-2xl flex items-center justify-center text-primary font-bold text-2xl">
              {client.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h2 className="font-headline text-3xl text-on-surface">{client.name}</h2>
                {client.is_sample && (
                  <span className="text-[9px] font-bold uppercase tracking-widest text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded">
                    Sample
                  </span>
                )}
              </div>
              {client.email && <p className="text-on-surface-variant text-sm">{client.email}</p>}
              <p className="text-on-surface-variant text-xs capitalize mt-0.5">
                {(client.payment_type || "").replace(/_/g, " ") || "No type set"}
              </p>
            </div>
          </div>
          <StatusBadge status={summary.status} />
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Balance due</p>
            <p className="font-headline text-2xl text-primary">{formatCurrency(summary.balance, client.currency)}</p>
          </div>
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Collected</p>
            <p className="font-headline text-2xl text-on-surface">{formatCurrency(summary.collected, client.currency)}</p>
          </div>
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Total</p>
            <p className="font-headline text-2xl text-on-surface-variant">{formatCurrency(Number(client.total_amount), client.currency)}</p>
          </div>
        </div>

        <div className="h-2 bg-surface-container-low rounded-full overflow-hidden mb-6">
          <div className="h-full bg-primary rounded-full transition-all duration-700" style={{ width: `${summary.progressPct}%` }} />
        </div>

        <div className="flex gap-3 text-xs text-on-surface-variant">
          <span>Start: {formatDate(client.start_date)}</span>
          <span>•</span>
          <span>Next due: {formatDate(client.next_due_date)}</span>
        </div>
        {client.notes && (
          <p className="text-sm text-on-surface-variant mt-3 bg-surface-container-low rounded-xl px-4 py-3">
            {client.notes}
          </p>
        )}
      </div>

      <ClientActions clientId={client.id} currency={client.currency} balance={summary.balance} />

      <div className="mt-8 space-y-8">
        <div className="flex items-center justify-between">
          <h3 className="font-headline text-2xl text-on-surface">Payment timeline</h3>
          {client.payments.length > 0 && (
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                ["Date,Amount,Currency,Method,Note"].concat(
                  client.payments.map((payment) =>
                    `${payment.paid_on},${payment.amount},${client.currency},${payment.method || ""},${(payment.note || "").replace(/,/g, " ")}`
                  )
                ).join("\n")
              )}`}
              download={`${client.name.replace(/\s+/g, "_")}_payments.csv`}
              className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant border border-outline-variant/30 px-3 py-1.5 rounded-xl hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-sm">download</span>
              Export CSV
            </a>
          )}
        </div>

        {client.payments.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/10">
            <p className="font-bold text-on-surface text-sm mb-1">No payments logged yet</p>
            <p className="text-on-surface-variant text-xs">Use the &quot;Log payment&quot; button above to record received payments.</p>
          </div>
        ) : (
          <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/15 overflow-hidden">
            <div className="divide-y divide-outline-variant/10">
              {client.payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-surface-container-low transition-colors">
                  <div>
                    <p className="font-bold text-sm text-on-surface capitalize">{payment.method?.replace(/_/g, " ") || "Payment"}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{payment.note || "Payment received"}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-sm text-primary">+{formatCurrency(Number(payment.amount), client.currency)}</p>
                    <p className="text-[10px] text-on-surface-variant uppercase tracking-tight mt-0.5">{formatDate(payment.paid_on)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
