import { createClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateShort, getStatus } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("currency, business_name")
    .eq("id", user.id)
    .single();

  const currency = profile?.currency || "USD";

  // Fetch all clients with payment totals
  const { data: clients } = await supabase
    .from("clients")
    .select("*, payments(amount, paid_on)")
    .eq("user_id", user.id)
    .eq("archived", false)
    .order("next_due_date", { ascending: true });

  // Compute derived stats
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  let outstanding = 0;
  let collectedThisMonth = 0;
  let overdue = 0;
  const dueThisWeek: typeof clients = [];

  const enriched = (clients || []).map((c) => {
    const collected = (c.payments || []).reduce(
      (sum: number, p: { amount: number }) => sum + Number(p.amount),
      0
    );
    const balance = Number(c.total_amount) - collected;
    const status = getStatus(Number(c.total_amount), collected, c.next_due_date);
    return { ...c, collected, balance, status };
  });

  for (const c of enriched) {
    if (c.balance > 0) outstanding += c.balance;
    if (c.status === "overdue") overdue += c.balance;
    const dueDate = new Date(c.next_due_date);
    if (dueDate >= today && dueDate <= new Date(today.getTime() + 7 * 86400000)) {
      dueThisWeek.push(c);
    }
  }

  // Collected this month from payments
  const { data: thisMonthPayments } = await supabase
    .from("payments")
    .select("amount")
    .eq("user_id", user.id)
    .gte("paid_on", startOfMonth.toISOString().split("T")[0]);

  for (const p of thisMonthPayments || []) {
    collectedThisMonth += Number(p.amount);
  }

  // Recent payments
  const { data: recentPayments } = await supabase
    .from("payments")
    .select("*, clients(name)")
    .eq("user_id", user.id)
    .order("paid_on", { ascending: false })
    .limit(5);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="px-6 md:px-12 py-8 space-y-12 max-w-7xl">
      {/* Greeting */}
      <div className="hidden md:block -mb-4">
        <h2 className="font-headline text-4xl text-on-surface">{greeting},</h2>
        <p className="text-on-surface-variant text-sm mt-1">{profile?.business_name || "here's your ledger"}</p>
      </div>

      {/* Summary Tiles */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-surface-container-lowest p-8 rounded-3xl hover:shadow-xl hover:shadow-on-surface/5 transition-all duration-500">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-on-surface-variant">Outstanding</span>
            <div className="flex items-center text-primary bg-primary-fixed px-2 py-1 rounded-lg text-[10px] font-bold">
              <span className="material-symbols-outlined text-xs mr-1">account_balance</span>
              {enriched.filter((c) => c.balance > 0).length} invoices
            </div>
          </div>
          <div className="font-headline text-4xl text-primary">{formatCurrency(outstanding, currency)}</div>
          <div className="mt-4 h-1.5 w-full bg-surface-container-low rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-700"
              style={{ width: outstanding > 0 ? "65%" : "0%" }}
            />
          </div>
        </div>

        <div className="bg-primary-container p-8 rounded-3xl hover:shadow-xl hover:shadow-primary/20 transition-all duration-500">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-on-primary-container">Collected this month</span>
            <div className="flex items-center text-on-secondary-container bg-secondary-container px-2 py-1 rounded-lg text-[10px] font-bold">
              <span className="material-symbols-outlined text-xs mr-1">check_circle</span>
              {thisMonthPayments?.length || 0} payments
            </div>
          </div>
          <div className="font-headline text-4xl text-on-primary-container">
            {formatCurrency(collectedThisMonth, currency)}
          </div>
          <div className="mt-4 h-1.5 w-full bg-primary/20 rounded-full overflow-hidden">
            <div className="h-full bg-on-primary-container rounded-full" style={{ width: "82%" }} />
          </div>
        </div>

        <div className="bg-surface-container-high p-8 rounded-3xl hover:shadow-xl hover:shadow-error/5 transition-all duration-500">
          <div className="flex justify-between items-start mb-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-error">Overdue</span>
            <div className="flex items-center text-on-error-container bg-error-container px-2 py-1 rounded-lg text-[10px] font-bold">
              <span className="material-symbols-outlined text-xs mr-1">warning</span>
              {enriched.filter((c) => c.status === "overdue").length} clients
            </div>
          </div>
          <div className="font-headline text-4xl text-on-surface-variant">
            {formatCurrency(overdue, currency)}
          </div>
          <div className="mt-4 h-1.5 w-full bg-surface/50 rounded-full overflow-hidden">
            <div className="h-full bg-error rounded-full" style={{ width: overdue > 0 ? "40%" : "0%" }} />
          </div>
        </div>
      </section>

      {/* Due This Week */}
      <section>
        <div className="flex justify-between items-end mb-6">
          <div>
            <h3 className="font-headline text-2xl text-on-surface">Due this week</h3>
            <p className="text-on-surface-variant text-sm">
              {dueThisWeek.length > 0
                ? `${dueThisWeek.length} upcoming payment${dueThisWeek.length !== 1 ? "s" : ""} pending`
                : "Nothing due this week"}
            </p>
          </div>
          <Link href="/clients" className="text-primary font-bold text-sm hover:underline decoration-2 underline-offset-4">
            View all
          </Link>
        </div>

        {dueThisWeek.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-3xl p-12 text-center">
            <span className="material-symbols-outlined text-on-surface-variant text-4xl mb-3 block">event_available</span>
            <p className="text-on-surface-variant text-sm">All clear this week. No payments due.</p>
          </div>
        ) : (
          <div className="flex gap-6 overflow-x-auto pb-4 scrollbar-hide -mx-6 px-6 snap-x">
            {(dueThisWeek as ReturnType<typeof enriched.map>).map((c: {
              id: string; name: string; notes?: string; total_amount: number;
              balance: number; next_due_date: string; status: string;
            }) => (
              <Link
                key={c.id}
                href={`/clients/${c.id}`}
                className="min-w-[300px] bg-surface-container-lowest p-6 rounded-3xl border border-outline-variant/15 snap-start shadow-sm hover:shadow-lg transition-all duration-300 block"
              >
                <div className="flex justify-between items-start mb-6">
                  <div className="w-12 h-12 bg-secondary-container rounded-2xl flex items-center justify-center text-primary font-bold text-xl">
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                  <StatusBadge status={c.status as Parameters<typeof StatusBadge>[0]["status"]} />
                </div>
                <h4 className="font-bold text-on-surface mb-1">{c.name}</h4>
                <p className="text-on-surface-variant text-xs mb-4 line-clamp-1">{c.notes || "No notes"}</p>
                <div className="flex justify-between items-end mb-2">
                  <span className="text-2xl font-headline text-primary">
                    {formatCurrency(c.balance, currency)}
                  </span>
                  <span className="text-[10px] text-on-surface-variant">
                    Due {formatDateShort(c.next_due_date)}
                  </span>
                </div>
                <div className="h-1 bg-surface-container-low rounded-full">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{
                      width: `${Math.min(100, (Number(c.total_amount) - c.balance) / Number(c.total_amount) * 100)}%`,
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Payments */}
      <section className="max-w-4xl">
        <div className="flex justify-between items-end mb-6">
          <h3 className="font-headline text-2xl text-on-surface">Recent payments</h3>
          <Link href="/summary" className="text-on-surface-variant font-medium text-xs hover:text-primary transition-colors">
            View summary
          </Link>
        </div>

        {!recentPayments?.length ? (
          <div className="bg-surface-container-lowest rounded-3xl p-12 text-center">
            <span className="material-symbols-outlined text-on-surface-variant text-4xl mb-3 block">payments</span>
            <p className="font-bold text-on-surface mb-1">No payments yet</p>
            <p className="text-on-surface-variant text-sm">Log your first payment using the button above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentPayments.map((p, i) => (
              <div
                key={p.id}
                className={`flex items-center justify-between p-5 rounded-2xl transition-all group ${
                  i % 2 === 0 ? "bg-surface-container-lowest" : "bg-surface"
                } hover:bg-surface-container-low`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                      payments
                    </span>
                  </div>
                  <div>
                    <h5 className="font-bold text-sm">{(p.clients as { name: string } | null)?.name || "Unknown"}</h5>
                    <p className="text-xs text-on-surface-variant capitalize">{p.method.replace("_", " ")} • {p.note || "Payment"}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary">+{formatCurrency(Number(p.amount), currency)}</p>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-tighter">
                    {formatDateShort(p.paid_on)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
