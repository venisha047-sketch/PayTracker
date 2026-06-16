import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/utils";
import { MonthlyChart } from "@/components/summary/monthly-chart";
import { GuestSummary } from "@/components/guest/guest-summary";

export const dynamic = "force-dynamic";

export default async function SummaryPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <GuestSummary />;

  const { data: profile } = await supabase.from("profiles").select("currency").eq("id", user.id).single();
  const currency = profile?.currency || "USD";

  // Last 6 months
  const months: { label: string; start: string; end: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const start = d.toISOString().split("T")[0];
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().split("T")[0];
    months.push({
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      start,
      end,
    });
  }

  const { data: payments } = await supabase
    .from("payments")
    .select("amount, paid_on")
    .eq("user_id", user.id)
    .gte("paid_on", months[0].start)
    .lte("paid_on", months[months.length - 1].end);

  const { data: clients } = await supabase
    .from("clients")
    .select("total_amount, start_date, payments(amount)")
    .eq("user_id", user.id)
    .eq("archived", false);

  // Aggregate per month
  const chartData = months.map((m) => {
    const monthPayments = (payments || []).filter(
      (p) => p.paid_on >= m.start && p.paid_on <= m.end
    );
    const collected = monthPayments.reduce((s, p) => s + Number(p.amount), 0);
    const invoiced = (clients || [])
      .filter((c) => c.start_date >= m.start && c.start_date <= m.end)
      .reduce((s, c) => s + Number(c.total_amount), 0);
    return { label: m.label, collected, invoiced };
  });

  // YTD totals
  const ytdStart = new Date(new Date().getFullYear(), 0, 1).toISOString().split("T")[0];
  const { data: ytdPayments } = await supabase
    .from("payments")
    .select("amount")
    .eq("user_id", user.id)
    .gte("paid_on", ytdStart);

  const ytdCollected = (ytdPayments || []).reduce((s, p) => s + Number(p.amount), 0);
  const ytdInvoiced = (clients || [])
    .filter((c) => c.start_date >= ytdStart)
    .reduce((s, c) => s + Number(c.total_amount), 0);

  const allTimeCollected = (clients || []).reduce((s, c) => {
    const coll = (c.payments || []).reduce((ss: number, p: { amount: number }) => ss + Number(p.amount), 0);
    return s + coll;
  }, 0);

  return (
    <div className="px-6 md:px-12 py-8 max-w-4xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Summary</h3>
      <p className="text-on-surface-variant text-sm mb-8">Your financial overview at a glance.</p>

      {/* YTD tiles */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        {[
          { label: "YTD Invoiced", value: formatCurrency(ytdInvoiced, currency) },
          { label: "YTD Collected", value: formatCurrency(ytdCollected, currency) },
          { label: "All-time collected", value: formatCurrency(allTimeCollected, currency) },
          { label: "Active clients", value: String((clients || []).length) },
        ].map((tile) => (
          <div key={tile.label} className="bg-surface-container-lowest p-5 rounded-2xl">
            <p className="text-[10px] uppercase tracking-widest text-on-surface-variant mb-2">{tile.label}</p>
            <p className="font-headline text-2xl text-primary">{tile.value}</p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="bg-surface-container-lowest rounded-3xl p-6 md:p-8 mb-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h4 className="font-headline text-xl text-on-surface">Last 6 months</h4>
            <p className="text-on-surface-variant text-xs mt-0.5">Collected vs invoiced</p>
          </div>
          <div className="flex gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-primary" />
              <span className="text-on-surface-variant">Collected</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-sm bg-primary-fixed" />
              <span className="text-on-surface-variant">Invoiced</span>
            </div>
          </div>
        </div>
        <MonthlyChart data={chartData} currency={currency} />
      </div>

      {/* Monthly breakdown list */}
      <h4 className="font-headline text-xl text-on-surface mb-4">Monthly breakdown</h4>
      <div className="space-y-3">
        {[...chartData].reverse().map((m) => {
          const pct = m.invoiced > 0 ? Math.min(100, (m.collected / m.invoiced) * 100) : 0;
          return (
            <div key={m.label} className="bg-surface-container-lowest p-5 rounded-2xl">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-bold text-on-surface">{m.label}</span>
                <span className="text-xs text-on-surface-variant">{Math.round(pct)}% collected</span>
              </div>
              <div className="flex gap-6 mb-3">
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Invoiced</p>
                  <p className="font-headline text-lg text-on-surface">{formatCurrency(m.invoiced, currency)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-widest mb-1">Collected</p>
                  <p className="font-headline text-lg text-primary">{formatCurrency(m.collected, currency)}</p>
                </div>
              </div>
              <div className="h-1.5 bg-surface-container-low rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-700"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
