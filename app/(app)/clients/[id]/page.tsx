import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, getStatus } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ClientActions } from "@/components/clients/client-actions";
import { GuestClientDetail } from "@/components/guest/guest-client-detail";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <GuestClientDetail clientId={id} />;

  const { data: profile } = await supabase.from("profiles").select("currency").eq("id", user.id).single();
  const baseCurrency = profile?.currency || "USD";

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!client) notFound();

  const { data: payments } = await supabase
    .from("payments")
    .select("*")
    .eq("client_id", id)
    .order("paid_on", { ascending: false });

  const collected = (payments || []).reduce((s, p) => s + Number(p.amount), 0);
  const balance = Number(client.total_amount) - collected;
  const status = getStatus(Number(client.total_amount), collected, client.next_due_date);
  const currency = (client.currency as string) || baseCurrency;

  const progressPct = Math.min(100, (collected / Number(client.total_amount)) * 100);

  return (
    <div className="px-6 md:px-12 py-8 max-w-4xl">
      {/* Back */}
      <Link href="/clients" className="flex items-center gap-1 text-on-surface-variant text-sm mb-6 hover:text-primary transition-colors">
        <span className="material-symbols-outlined text-sm">arrow_back</span>
        All clients
      </Link>

      {/* Header card */}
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
              {client.email && (
                <p className="text-on-surface-variant text-sm">{client.email}</p>
              )}
              <p className="text-on-surface-variant text-xs capitalize mt-0.5">
                {(client.payment_type || "").replace(/_/g, " ") || "No type set"}
              </p>
            </div>
          </div>
          <StatusBadge status={status} />
        </div>

        {/* Balance */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Balance due</p>
            <p className="font-headline text-2xl text-primary">{formatCurrency(balance, currency)}</p>
          </div>
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Collected</p>
            <p className="font-headline text-2xl text-on-surface">{formatCurrency(collected, currency)}</p>
          </div>
          <div>
            <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Total</p>
            <p className="font-headline text-2xl text-on-surface-variant">{formatCurrency(Number(client.total_amount), currency)}</p>
          </div>
        </div>

        <div className="h-2 bg-surface-container-low rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-primary rounded-full transition-all duration-700"
            style={{ width: `${progressPct}%` }}
          />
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

      {/* Actions */}
      <ClientActions clientId={client.id} currency={currency} balance={balance} />

      {/* ── PAYMENT TIMELINE ── */}
      <div className="mt-8 space-y-8">
        <div className="flex items-center justify-between">
          <h3 className="font-headline text-2xl text-on-surface">Payment timeline</h3>
          {payments && payments.length > 0 && (
            <a
              href={`data:text/csv;charset=utf-8,${encodeURIComponent(
                ["Date,Amount,Currency,Method,Note"].concat(
                  payments.map((p) =>
                    `${p.paid_on},${p.amount},${currency},${p.method || ""},${(p.note || "").replace(/,/g, " ")}`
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

        {/* ── DUE NOW ── */}
        {balance > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${status === "overdue" ? "bg-error" : "bg-primary"}`} />
              <h4 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">
                {status === "overdue" ? "Overdue" : "Due now"}
              </h4>
            </div>
            <div className={`rounded-2xl p-5 flex items-center justify-between border ${
              status === "overdue"
                ? "bg-error-container border-error/20"
                : "bg-primary-container border-primary/10"
            }`}>
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  status === "overdue" ? "bg-error/15" : "bg-primary/10"
                }`}>
                  <span className={`material-symbols-outlined text-xl ${
                    status === "overdue" ? "text-error" : "text-primary"
                  }`} style={{ fontVariationSettings: "'FILL' 1" }}>
                    {status === "overdue" ? "warning" : "schedule"}
                  </span>
                </div>
                <div>
                  <p className={`font-bold text-sm ${status === "overdue" ? "text-on-error-container" : "text-on-primary-container"}`}>
                    {status === "overdue" ? "Payment overdue" : "Payment due"}
                  </p>
                  <p className={`text-xs mt-0.5 ${status === "overdue" ? "text-on-error-container/70" : "text-on-primary-container/70"}`}>
                    Due date: {formatDate(client.next_due_date)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className={`font-bold text-lg ${status === "overdue" ? "text-error" : "text-on-primary-container"}`}>
                  {formatCurrency(balance, currency)}
                </p>
                <p className={`text-[10px] uppercase tracking-wider mt-0.5 ${status === "overdue" ? "text-on-error-container/60" : "text-on-primary-container/60"}`}>
                  outstanding
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── PAID ── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-secondary" />
            <h4 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Paid</h4>
            {payments && payments.length > 0 && (
              <span className="ml-auto text-xs text-on-surface-variant font-medium">
                {payments.length} payment{payments.length !== 1 ? "s" : ""} · {formatCurrency(collected, currency)} total
              </span>
            )}
          </div>

          {!payments?.length ? (
            <div className="bg-surface-container-lowest rounded-2xl p-8 text-center border border-outline-variant/10">
              <span className="material-symbols-outlined text-on-surface-variant text-3xl mb-2 block">receipt_long</span>
              <p className="font-bold text-on-surface text-sm mb-1">No payments logged yet</p>
              <p className="text-on-surface-variant text-xs">Use the &quot;Log payment&quot; button above to record received payments.</p>
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/15 overflow-hidden">
              {/* Timeline line container */}
              <div className="divide-y divide-outline-variant/10">
                {payments.map((p, i) => (
                  <div key={p.id} className="flex items-center gap-4 px-5 py-4 group hover:bg-surface-container-low transition-colors">
                    {/* Timeline dot + line */}
                    <div className="flex flex-col items-center flex-shrink-0 self-stretch">
                      <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                        <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                      </div>
                      {i < payments.length - 1 && (
                        <div className="w-px flex-1 bg-outline-variant/20 mt-1" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 py-1">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-bold text-sm text-on-surface capitalize">{p.method?.replace(/_/g, " ") || "Payment"}</p>
                          <p className="text-xs text-on-surface-variant mt-0.5">{p.note || "Payment received"}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-bold text-sm text-primary">+{formatCurrency(Number(p.amount), currency)}</p>
                          <p className="text-[10px] text-on-surface-variant uppercase tracking-tight mt-0.5">{formatDate(p.paid_on)}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── UPCOMING / FUTURE ── */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-outline-variant" />
            <h4 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Upcoming</h4>
          </div>

          {balance <= 0 ? (
            <div className="bg-surface-container-lowest rounded-2xl p-6 flex items-center gap-4 border border-outline-variant/10">
              <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-secondary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>task_alt</span>
              </div>
              <div>
                <p className="font-bold text-sm text-on-surface">Fully paid up</p>
                <p className="text-xs text-on-surface-variant mt-0.5">No upcoming payments. This client&apos;s balance is cleared.</p>
              </div>
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 overflow-hidden">
              <div className="flex items-center gap-4 px-5 py-4">
                <div className="w-8 h-8 rounded-full border-2 border-dashed border-outline-variant flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-base text-on-surface-variant">schedule</span>
                </div>
                <div className="flex-1">
                  <p className="font-bold text-sm text-on-surface-variant">Next payment expected</p>
                  <p className="text-xs text-on-surface-variant/70 mt-0.5">
                    {client.payment_type ? `${client.payment_type} · ` : ""}
                    Due {formatDate(client.next_due_date)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-on-surface-variant">{formatCurrency(balance, currency)}</p>
                  <p className="text-[10px] text-on-surface-variant/60 uppercase tracking-tight mt-0.5">remaining</p>
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
