import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDate, getStatus } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ClientActions } from "@/components/clients/client-actions";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("currency").eq("id", user.id).single();
  const currency = profile?.currency || "USD";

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
                {client.payment_type.replace(/_/g, " ")}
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

      {/* Payment history */}
      <div className="mt-8">
        <h3 className="font-headline text-2xl text-on-surface mb-4">Payment history</h3>
        {!payments?.length ? (
          <div className="bg-surface-container-lowest rounded-3xl p-12 text-center">
            <span className="material-symbols-outlined text-on-surface-variant text-4xl mb-3 block">receipt_long</span>
            <p className="font-bold text-on-surface mb-1">No payments logged yet</p>
            <p className="text-on-surface-variant text-sm">Log the first payment to start tracking.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {payments.map((p, i) => (
              <div
                key={p.id}
                className={`flex items-center justify-between p-5 rounded-2xl ${
                  i % 2 === 0 ? "bg-surface-container-lowest" : "bg-surface"
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>payments</span>
                  </div>
                  <div>
                    <p className="font-bold text-sm capitalize">{p.method.replace("_", " ")}</p>
                    <p className="text-xs text-on-surface-variant">{p.note || "Payment received"}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">+{formatCurrency(Number(p.amount), currency)}</p>
                  <p className="text-[10px] text-on-surface-variant uppercase">{formatDate(p.paid_on)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
