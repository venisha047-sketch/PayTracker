"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCurrency, formatDate, formatDateShort, getStatus } from "@/lib/utils";
import { readGuestLedger, type GuestLedger } from "@/lib/guest-ledger";

export function GuestDashboard() {
  const [ledger, setLedger] = useState<GuestLedger | null>(null);

  useEffect(() => {
    const load = () => setLedger(readGuestLedger());
    load();
    window.addEventListener("paytrack:guest-ledger-updated", load);
    return () => window.removeEventListener("paytrack:guest-ledger-updated", load);
  }, []);

  const data = useMemo(() => {
    if (!ledger) return null;

    const currency = ledger.profile.currency || "USD";
    const clients = ledger.clients
      .filter((client) => !client.archived)
      .map((client) => {
        const payments = ledger.payments.filter((payment) => payment.client_id === client.id);
        const collected = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
        const balance = Number(client.total_amount) - collected;
        const status = getStatus(Number(client.total_amount), collected, client.next_due_date);
        return { ...client, payments, collected, balance, status };
      })
      .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const dueLimit = new Date(today.getTime() + 7 * 86400000);

    const outstanding = clients.reduce((sum, client) => sum + Math.max(0, client.balance), 0);
    const overdue = clients
      .filter((client) => client.status === "overdue")
      .reduce((sum, client) => sum + Math.max(0, client.balance), 0);
    const dueThisWeek = clients.filter((client) => {
      const dueDate = new Date(client.next_due_date);
      return dueDate >= today && dueDate <= dueLimit;
    });
    const thisMonthPayments = ledger.payments.filter(
      (payment) => new Date(payment.paid_on) >= startOfMonth
    );
    const collectedThisMonth = thisMonthPayments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    );
    const recentPayments = [...ledger.payments]
      .sort((a, b) => b.paid_on.localeCompare(a.paid_on))
      .slice(0, 5)
      .map((payment) => ({
        ...payment,
        clients: ledger.clients.find((client) => client.id === payment.client_id) ?? null,
      }));

    return {
      clients,
      collectedThisMonth,
      currency,
      dueThisWeek,
      outstanding,
      overdue,
      recentPayments,
      thisMonthPayments,
    };
  }, [ledger]);

  if (!data) {
    return <div className="px-6 md:px-12 py-8 text-on-surface-variant">Loading guest ledger...</div>;
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="px-6 md:px-12 py-8 space-y-12 w-full max-w-7xl">
      <div className="rounded-3xl bg-primary-container p-5 text-on-primary-container">
        <p className="text-xs font-bold uppercase tracking-widest mb-1">Guest mode</p>
        <p className="text-sm">
          Try PayTrack instantly. Your guest ledger is stored in this browser until you save it to cloud.
        </p>
      </div>

      <div className="hidden md:block -mb-4">
        <h2 className="font-headline text-4xl text-on-surface">{greeting},</h2>
        <p className="text-on-surface-variant text-sm mt-1">here&apos;s your guest ledger</p>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-surface-container-lowest p-8 rounded-3xl overflow-hidden">
          <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-on-surface-variant">Outstanding</span>
            <div className="flex items-center text-primary bg-primary-fixed px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap">
              {data.clients.filter((client) => client.balance > 0).length} invoices
            </div>
          </div>
          <div className="font-headline text-3xl md:text-4xl text-primary truncate">{formatCurrency(data.outstanding, data.currency)}</div>
        </div>

        <div className="bg-primary-container p-8 rounded-3xl overflow-hidden">
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-on-primary-container">Collected this month</span>
          <div className="font-headline text-3xl md:text-4xl text-on-primary-container mt-4 truncate">
            {formatCurrency(data.collectedThisMonth, data.currency)}
          </div>
          <p className="text-[10px] text-on-primary-container/70 mt-3">{data.thisMonthPayments.length} payments</p>
        </div>

        <div className="bg-surface-container-high p-8 rounded-3xl overflow-hidden">
          <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-error">Overdue</span>
          <div className="font-headline text-3xl md:text-4xl text-on-surface-variant mt-4 truncate">{formatCurrency(data.overdue, data.currency)}</div>
          <p className="text-[10px] text-on-surface-variant mt-3">
            {data.clients.filter((client) => client.status === "overdue").length} clients
          </p>
        </div>
      </section>

      <section>
        <div className="flex justify-between items-end mb-6">
          <div>
            <h3 className="font-headline text-2xl text-on-surface">Client accounts</h3>
            <p className="text-on-surface-variant text-sm">
              {data.clients.length} client{data.clients.length !== 1 ? "s" : ""} · tap to see payment breakdown
            </p>
          </div>
          <Link href="/clients" className="text-primary font-bold text-sm hover:underline decoration-2 underline-offset-4">
            View all
          </Link>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/15 overflow-hidden">
          <div className="divide-y divide-outline-variant/10">
            {data.clients.map((client) => {
              const pct = Math.min(100, (client.collected / (client.total_amount || 1)) * 100);
              return (
                <Link
                  key={client.id}
                  href={`/clients/${client.id}`}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-surface-container-low transition-colors group"
                >
                  <div className="w-10 h-10 flex-shrink-0 bg-secondary-container rounded-xl flex items-center justify-center text-primary font-bold text-sm">
                    {client.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="font-bold text-sm text-on-surface truncate">{client.name}</p>
                      {client.is_sample && (
                        <span className="text-[8px] font-bold uppercase tracking-widest text-on-surface-variant bg-surface-container-high px-1.5 py-0.5 rounded">
                          Sample
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Due {formatDateShort(client.next_due_date)}
                    </p>
                    <div className="mt-2 h-1 bg-surface-container-low rounded-full w-full overflow-hidden">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-sm text-primary">{formatCurrency(Math.max(0, client.balance), client.currency)}</p>
                    <p className="text-[10px] text-on-surface-variant mt-0.5">of {formatCurrency(client.total_amount, client.currency)}</p>
                  </div>
                  <div className="hidden sm:block">
                    <StatusBadge status={client.status} />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section>
        <div className="flex justify-between items-end mb-6">
          <div>
            <h3 className="font-headline text-2xl text-on-surface">Due this week</h3>
            <p className="text-on-surface-variant text-sm">
              {data.dueThisWeek.length > 0
                ? `${data.dueThisWeek.length} upcoming payment${data.dueThisWeek.length !== 1 ? "s" : ""} pending`
                : "Nothing due this week"}
            </p>
          </div>
        </div>

        {data.dueThisWeek.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-3xl p-12 text-center">
            <p className="text-on-surface-variant text-sm">All clear this week. No payments due.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {data.dueThisWeek.map((client) => (
              <Link key={client.id} href={`/clients/${client.id}`} className="bg-surface-container-lowest p-6 rounded-3xl block">
                <StatusBadge status={client.status} />
                <h4 className="font-bold text-on-surface mt-5 mb-1">{client.name}</h4>
                <p className="text-on-surface-variant text-xs mb-4">{client.notes || "No notes"}</p>
                <div className="flex justify-between items-end">
                  <span className="text-2xl font-headline text-primary">{formatCurrency(client.balance, client.currency)}</span>
                  <span className="text-[10px] text-on-surface-variant">Due {formatDateShort(client.next_due_date)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="max-w-4xl">
        <div className="flex justify-between items-end mb-6">
          <h3 className="font-headline text-2xl text-on-surface">Recent payments</h3>
          <Link href="/summary" className="text-on-surface-variant font-medium text-xs hover:text-primary transition-colors">
            View summary
          </Link>
        </div>

        {!data.recentPayments.length ? (
          <div className="bg-surface-container-lowest rounded-3xl p-12 text-center">
            <p className="font-bold text-on-surface mb-1">No payments yet</p>
            <p className="text-on-surface-variant text-sm">Log your first payment using the + button.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.recentPayments.map((payment, index) => (
              <div
                key={payment.id}
                className={`flex items-center justify-between p-5 rounded-2xl ${index % 2 === 0 ? "bg-surface-container-lowest" : "bg-surface"}`}
              >
                <div>
                  <h5 className="font-bold text-sm">{payment.clients?.name || "Unknown"}</h5>
                  <p className="text-xs text-on-surface-variant capitalize">{payment.method?.replace("_", " ")} · {payment.note || "Payment"}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">+{formatCurrency(Number(payment.amount), data.currency)}</p>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-tighter">{formatDate(payment.paid_on)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
