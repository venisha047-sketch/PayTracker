"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, formatDate, getStatus, STATUS_CONFIG } from "@/lib/utils";
import { readGuestLedger } from "@/lib/guest-ledger";
import { ClientListSkeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";

type Client = {
  id: string;
  name: string;
  email: string | null;
  payment_type: string;
  total_amount: number;
  currency: string;
  next_due_date: string;
  start_date: string;
  notes: string | null;
  is_sample: boolean;
  payments: { amount: number }[];
  collected: number;
  balance: number;
  status: ReturnType<typeof getStatus>;
};

const STATUS_FILTERS = ["all", "overdue", "due_soon", "partial", "paid_up"] as const;
type StatusFilter = typeof STATUS_FILTERS[number];
type ViewMode = "cards" | "accounts";
type SortKey = "name" | "balance" | "collected" | "total_amount" | "next_due_date";

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [currency, setCurrency] = useState("USD");
  const [view, setView] = useState<ViewMode>("cards");
  const [sortKey, setSortKey] = useState<SortKey>("next_due_date");
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    function loadGuestLedger() {
      const ledger = readGuestLedger();
      setCurrency(ledger.profile.currency || "USD");
      setClients(
        ledger.clients
          .filter((client) => !client.archived)
          .map((client) => {
            const payments = ledger.payments.filter((payment) => payment.client_id === client.id);
            const collected = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
            return {
              ...client,
              payments,
              total_amount: Number(client.total_amount),
              currency: client.currency || ledger.profile.currency || "USD",
              collected,
              balance: Number(client.total_amount) - collected,
              status: getStatus(Number(client.total_amount), collected, client.next_due_date),
            };
          })
      );
      setLoading(false);
    }

    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        loadGuestLedger();
        return;
      }

      const [{ data: profile }, { data: raw }] = await Promise.all([
        supabase.from("profiles").select("currency").eq("id", user.id).single(),
        supabase.from("clients").select("*, payments(amount)").eq("user_id", user.id).eq("archived", false).order("next_due_date", { ascending: true }),
      ]);

      setCurrency(profile?.currency || "USD");
      setClients(
        (raw || []).map((c) => {
          const collected = (c.payments || []).reduce((s: number, p: { amount: number }) => s + Number(p.amount), 0);
          return {
            ...c,
            total_amount: Number(c.total_amount),
            currency: (c.currency as string) || (profile?.currency as string) || "USD",
            collected,
            balance: Number(c.total_amount) - collected,
            status: getStatus(Number(c.total_amount), collected, c.next_due_date),
          };
        })
      );
      setLoading(false);
    }
    load();
    window.addEventListener("paytrack:guest-ledger-updated", loadGuestLedger);
    return () => window.removeEventListener("paytrack:guest-ledger-updated", loadGuestLedger);
  }, []);

  const filtered = clients
    .filter((c) => {
      const matchesSearch =
        !search || c.name.toLowerCase().includes(search.toLowerCase()) || (c.email || "").toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || c.status === filter;
      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      let av: number | string = a[sortKey] as number | string;
      let bv: number | string = b[sortKey] as number | string;
      if (typeof av === "string" && typeof bv === "string") {
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(true); }
  }

  function SortIcon({ k }: { k: SortKey }) {
    if (sortKey !== k) return <span className="material-symbols-outlined text-sm opacity-30">unfold_more</span>;
    return <span className="material-symbols-outlined text-sm text-primary">{sortAsc ? "arrow_upward" : "arrow_downward"}</span>;
  }

  // totals for accounts view footer
  const totals = filtered.reduce(
    (acc, c) => ({ total: acc.total + c.total_amount, collected: acc.collected + c.collected, balance: acc.balance + c.balance }),
    { total: 0, collected: 0, balance: 0 }
  );

  return (
    <div className="px-6 md:px-12 py-8 max-w-6xl">

      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h3 className="font-headline text-3xl text-on-surface">Clients</h3>
          <p className="text-on-surface-variant text-sm mt-1">
            {clients.length} client{clients.length !== 1 ? "s" : ""} · {formatCurrency(totals.balance, currency)} outstanding
          </p>
        </div>
        <Link
          href="/clients/new"
          className="bg-primary text-on-primary py-2.5 px-5 rounded-2xl font-medium text-sm flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined text-sm">add</span>
          Add client
        </Link>
      </div>

      {/* Search + View toggle */}
      <div className="flex gap-3 mb-4">
        <div className="flex-1 flex items-center gap-3 bg-surface-container-lowest border border-outline-variant/20 rounded-2xl px-4 py-2.5">
          <span className="material-symbols-outlined text-on-surface-variant text-xl">search</span>
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 bg-transparent text-sm text-on-surface outline-none placeholder:text-on-surface-variant/50"
          />
          {search && (
            <button onClick={() => setSearch("")} className="text-on-surface-variant hover:text-on-surface">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          )}
        </div>
        {/* View toggle */}
        <div className="flex bg-surface-container-low rounded-2xl p-1 gap-1">
          <button
            onClick={() => setView("cards")}
            className={`p-2 rounded-xl transition-all ${view === "cards" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
            title="Card view"
          >
            <span className="material-symbols-outlined text-xl">grid_view</span>
          </button>
          <button
            onClick={() => setView("accounts")}
            className={`p-2 rounded-xl transition-all ${view === "accounts" ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
            title="Accounts view"
          >
            <span className="material-symbols-outlined text-xl">table_rows</span>
          </button>
        </div>
      </div>

      {/* Status filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mb-6">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition-all ${
              filter === s
                ? "bg-primary text-on-primary"
                : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
            }`}
          >
            {s === "all" ? "All" : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG].label}
          </button>
        ))}
      </div>

      {loading ? (
        <ClientListSkeleton />
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-surface-container-lowest rounded-3xl">
          <span className="material-symbols-outlined text-on-surface-variant text-5xl mb-4 block">group_off</span>
          <p className="font-bold text-on-surface mb-1">
            {search || filter !== "all" ? "No clients match your filter" : "No clients yet"}
          </p>
          <p className="text-on-surface-variant text-sm mb-6">
            {search || filter !== "all" ? "Try a different search or filter." : "Add your first client to start tracking payments."}
          </p>
          {!search && filter === "all" && (
            <Link href="/clients/new" className="text-primary font-medium text-sm hover:underline">
              Add your first client
            </Link>
          )}
        </div>

      ) : view === "cards" ? (
        /* ── CARD VIEW ── */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {filtered.map((c) => (
            <Link
              key={c.id}
              href={`/clients/${c.id}`}
              className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/15 hover:shadow-lg transition-all duration-300 block group"
            >
              {c.is_sample && (
                <span className="text-[9px] font-bold uppercase tracking-widest text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded mb-3 inline-block">Sample</span>
              )}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-secondary-container rounded-2xl flex items-center justify-center text-primary font-bold text-lg group-hover:scale-105 transition-transform">
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-on-surface">{c.name}</h4>
                    <p className="text-xs text-on-surface-variant capitalize">{c.payment_type}</p>
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="flex justify-between items-end mb-3">
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Balance due</p>
                  <p className="font-headline text-2xl text-primary">{formatCurrency(c.balance, c.currency)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Total</p>
                  <p className="text-sm font-medium text-on-surface-variant">{formatCurrency(c.total_amount, c.currency)}</p>
                </div>
              </div>
              <div className="h-1.5 bg-surface-container-low rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${STATUS_CONFIG[c.status].dot}`}
                  style={{ width: `${Math.min(100, (c.collected / c.total_amount) * 100)}%` }}
                />
              </div>
            </Link>
          ))}
        </div>

      ) : (
        /* ── ACCOUNTS VIEW ── */
        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/15 overflow-hidden">

          {/* Summary bar */}
          <div className="grid grid-cols-3 gap-px bg-outline-variant/10 border-b border-outline-variant/15">
            {[
              { label: "Total invoiced", value: formatCurrency(totals.total, currency) },
              { label: "Total collected", value: formatCurrency(totals.collected, currency) },
              { label: "Total outstanding", value: formatCurrency(totals.balance, currency), highlight: true },
            ].map((t) => (
              <div key={t.label} className="bg-surface-container-lowest px-5 py-4">
                <p className="text-[10px] uppercase tracking-widest text-on-surface-variant mb-1">{t.label}</p>
                <p className={`font-headline text-xl ${t.highlight ? "text-primary" : "text-on-surface"}`}>{t.value}</p>
              </div>
            ))}
          </div>

          {/* Table header */}
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_100px] gap-2 px-5 py-3 border-b border-outline-variant/15 bg-surface-container-low">
            {([
              { label: "Client", key: "name" },
              { label: "Total", key: "total_amount" },
              { label: "Collected", key: "collected" },
              { label: "Balance", key: "balance" },
              { label: "Due date", key: "next_due_date" },
            ] as { label: string; key: SortKey }[]).map((col) => (
              <button
                key={col.key}
                onClick={() => toggleSort(col.key)}
                className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant hover:text-on-surface transition-colors text-left"
              >
                {col.label}
                <SortIcon k={col.key} />
              </button>
            ))}
            <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Status</span>
          </div>

          {/* Table rows */}
          <div className="divide-y divide-outline-variant/10">
            {filtered.map((c) => {
              const pct = Math.min(100, (c.collected / c.total_amount) * 100);
              return (
                <Link
                  key={c.id}
                  href={`/clients/${c.id}`}
                  className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_100px] gap-2 px-5 py-4 hover:bg-surface-container-low transition-colors items-center group"
                >
                  {/* Client */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 flex-shrink-0 bg-secondary-container rounded-xl flex items-center justify-center text-primary font-bold text-sm group-hover:scale-105 transition-transform">
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-on-surface truncate">{c.name}</p>
                      <p className="text-xs text-on-surface-variant truncate capitalize">{c.payment_type || "No type set"}</p>
                    </div>
                  </div>

                  {/* Total */}
                  <div>
                    <p className="text-sm font-medium text-on-surface">{formatCurrency(c.total_amount, c.currency)}</p>
                    <div className="mt-1.5 h-1 bg-surface-container-low rounded-full overflow-hidden w-full">
                      <div className={`h-full rounded-full ${STATUS_CONFIG[c.status].dot}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Collected */}
                  <p className="text-sm font-medium text-on-surface">{formatCurrency(c.collected, c.currency)}</p>

                  {/* Balance */}
                  <p className={`text-sm font-bold ${c.balance > 0 ? "text-primary" : "text-on-surface-variant"}`}>
                    {formatCurrency(c.balance, c.currency)}
                  </p>

                  {/* Due date */}
                  <p className="text-xs text-on-surface-variant">{formatDate(c.next_due_date)}</p>

                  {/* Status */}
                  <StatusBadge status={c.status} />
                </Link>
              );
            })}
          </div>

          {/* Footer totals row */}
          <div className="grid grid-cols-[2fr_1fr_1fr_1fr_1fr_100px] gap-2 px-5 py-4 border-t-2 border-outline-variant/20 bg-surface-container-low">
            <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">{filtered.length} clients</p>
            <p className="text-sm font-bold text-on-surface">{formatCurrency(totals.total, currency)}</p>
            <p className="text-sm font-bold text-on-surface">{formatCurrency(totals.collected, currency)}</p>
            <p className="text-sm font-bold text-primary">{formatCurrency(totals.balance, currency)}</p>
            <div />
            <div />
          </div>
        </div>
      )}
    </div>
  );
}
