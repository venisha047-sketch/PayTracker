"use client";

import { useEffect, useMemo, useState } from "react";
import { MonthlyChart } from "@/components/summary/monthly-chart";
import { formatCurrency } from "@/lib/utils";
import { readGuestLedger, type GuestLedger } from "@/lib/guest-ledger";

export function GuestSummary() {
  const [ledger, setLedger] = useState<GuestLedger | null>(null);

  useEffect(() => {
    const load = () => setLedger(readGuestLedger());
    load();
    window.addEventListener("paytrack:guest-ledger-updated", load);
    return () => window.removeEventListener("paytrack:guest-ledger-updated", load);
  }, []);

  const data = useMemo(() => {
    if (!ledger) return null;

    const months: { label: string; start: string; end: string }[] = [];
    for (let index = 5; index >= 0; index--) {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - index);
      const start = date.toISOString().split("T")[0];
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 0).toISOString().split("T")[0];
      months.push({
        label: date.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        start,
        end,
      });
    }

    const activeClients = ledger.clients.filter((client) => !client.archived);
    const chartData = months.map((month) => {
      const monthPayments = ledger.payments.filter(
        (payment) => payment.paid_on >= month.start && payment.paid_on <= month.end
      );
      const collected = monthPayments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      const invoiced = activeClients
        .filter((client) => client.start_date >= month.start && client.start_date <= month.end)
        .reduce((sum, client) => sum + Number(client.total_amount), 0);
      return { label: month.label, collected, invoiced };
    });

    const ytdStart = new Date(new Date().getFullYear(), 0, 1).toISOString().split("T")[0];
    const ytdCollected = ledger.payments
      .filter((payment) => payment.paid_on >= ytdStart)
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    const ytdInvoiced = activeClients
      .filter((client) => client.start_date >= ytdStart)
      .reduce((sum, client) => sum + Number(client.total_amount), 0);
    const allTimeCollected = ledger.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);

    return {
      activeClients,
      allTimeCollected,
      chartData,
      currency: ledger.profile.currency || "USD",
      ytdCollected,
      ytdInvoiced,
    };
  }, [ledger]);

  if (!data) {
    return <div className="px-6 md:px-12 py-8 text-on-surface-variant">Loading summary...</div>;
  }

  return (
    <div className="px-6 md:px-12 py-8 max-w-4xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Summary</h3>
      <p className="text-on-surface-variant text-sm mb-8">Your guest financial overview at a glance.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {[
          { label: "YTD Invoiced", value: formatCurrency(data.ytdInvoiced, data.currency) },
          { label: "YTD Collected", value: formatCurrency(data.ytdCollected, data.currency) },
          { label: "All-time collected", value: formatCurrency(data.allTimeCollected, data.currency) },
          { label: "Active clients", value: String(data.activeClients.length) },
        ].map((tile) => (
          <div key={tile.label} className="bg-surface-container-lowest p-5 rounded-2xl">
            <p className="text-[10px] uppercase tracking-widest text-on-surface-variant mb-2">{tile.label}</p>
            <p className="font-headline text-2xl text-primary">{tile.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-8 mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h4 className="font-headline text-xl text-on-surface">Last 6 months</h4>
            <p className="text-on-surface-variant text-xs mt-0.5">Collected vs invoiced</p>
          </div>
        </div>
        <MonthlyChart data={data.chartData} currency={data.currency} />
      </div>

      <h4 className="font-headline text-xl text-on-surface mb-4">Monthly breakdown</h4>
      <div className="space-y-3">
        {[...data.chartData].reverse().map((month) => {
          const pct = month.invoiced > 0 ? Math.min(100, (month.collected / month.invoiced) * 100) : 0;
          return (
            <div key={month.label} className="bg-surface-container-lowest p-5 rounded-2xl">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-bold text-on-surface">{month.label}</span>
                <span className="text-xs text-on-surface-variant">{Math.round(pct)}% collected</span>
              </div>
              <div className="flex gap-6 mb-3">
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Invoiced</p>
                  <p className="font-headline text-lg text-on-surface">{formatCurrency(month.invoiced, data.currency)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Collected</p>
                  <p className="font-headline text-lg text-primary">{formatCurrency(month.collected, data.currency)}</p>
                </div>
              </div>
              <div className="h-1.5 bg-surface-container-low rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
