"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatCurrency, getStatus, STATUS_CONFIG } from "@/lib/utils";
import { ClientListSkeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";

type Client = {
  id: string;
  name: string;
  email: string | null;
  payment_type: string;
  total_amount: number;
  next_due_date: string;
  notes: string | null;
  is_sample: boolean;
  payments: { amount: number }[];
  collected: number;
  balance: number;
  status: ReturnType<typeof getStatus>;
};

const STATUS_FILTERS = ["all", "overdue", "due_soon", "partial", "paid_up"] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [currency, setCurrency] = useState("USD");

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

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
            collected,
            balance: Number(c.total_amount) - collected,
            status: getStatus(Number(c.total_amount), collected, c.next_due_date),
          };
        })
      );
      setLoading(false);
    }
    load();
  }, []);

  const filtered = clients.filter((c) => {
    const matchesSearch =
      !search || c.name.toLowerCase().includes(search.toLowerCase()) || (c.email || "").toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "all" || c.status === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="px-6 md:px-12 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h3 className="font-headline text-3xl text-on-surface">Clients</h3>
          <p className="text-on-surface-variant text-sm mt-1">
            {clients.length} client{clients.length !== 1 ? "s" : ""} total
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

      {/* Search */}
      <div className="flex items-center gap-3 bg-surface-container-lowest border border-outline-variant/20 rounded-2xl px-4 py-2.5 mb-4">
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

      {/* Status filter chips */}
      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide mb-6">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition-all capitalize ${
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
            {search || filter !== "all"
              ? "Try a different search or filter."
              : "Add your first client to start tracking payments."}
          </p>
          {!search && filter === "all" && (
            <Link href="/clients/new" className="text-primary font-medium text-sm hover:underline">
              Add your first client
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {filtered.map((c) => (
            <Link
              key={c.id}
              href={`/clients/${c.id}`}
              className="bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/15 hover:shadow-lg transition-all duration-300 block group"
            >
              {c.is_sample && (
                <span className="text-[9px] font-bold uppercase tracking-widest text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded mb-3 inline-block">
                  Sample
                </span>
              )}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-secondary-container rounded-2xl flex items-center justify-center text-primary font-bold text-lg group-hover:scale-105 transition-transform">
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-on-surface">{c.name}</h4>
                    <p className="text-xs text-on-surface-variant capitalize">{c.payment_type.replace("_", " ")}</p>
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <div className="flex justify-between items-end mb-3">
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Balance due</p>
                  <p className="font-headline text-2xl text-primary">{formatCurrency(c.balance, currency)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Total</p>
                  <p className="text-sm font-medium text-on-surface-variant">{formatCurrency(c.total_amount, currency)}</p>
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
      )}
    </div>
  );
}
