"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveGuestClient } from "@/lib/guest-ledger";

const CURRENCIES = ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY", "SGD", "AED", "CHF"];

type ClientData = {
  id?: string;
  name?: string;
  email?: string | null;
  payment_type?: string;
  total_amount?: number;
  currency?: string;
  start_date?: string;
  next_due_date?: string;
  notes?: string | null;
};

export function ClientForm({ client }: { client?: ClientData }) {
  const router = useRouter();
  const supabase = createClient();
  const isEdit = !!client?.id;

  const [form, setForm] = useState({
    name: client?.name || "",
    email: client?.email || "",
    payment_type: client?.payment_type || "",
    total_amount: client?.total_amount?.toString() || "",
    currency: client?.currency || "USD",
    start_date: client?.start_date || new Date().toISOString().split("T")[0],
    next_due_date: client?.next_due_date || "",
    notes: client?.notes || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      const payload = {
        name: form.name.trim(),
        email: form.email || null,
        payment_type: form.payment_type,
        total_amount: parseFloat(form.total_amount),
        currency: form.currency,
        start_date: form.start_date,
        next_due_date: form.next_due_date,
        notes: form.notes || null,
      };

      if (!user) {
        const id = saveGuestClient(payload, client?.id);
        router.push(`/clients/${id}`);
        router.refresh();
        return;
      }

      if (isEdit) {
        const { error } = await supabase.from("clients").update({ ...payload, user_id: user.id }).eq("id", client!.id);
        if (error) throw error;
        router.push(`/clients/${client!.id}`);
      } else {
        const { data, error } = await supabase.from("clients").insert({ ...payload, user_id: user.id }).select().single();
        if (error) throw error;
        router.push(`/clients/${data.id}`);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="sm:col-span-2">
          <label className="text-xs text-on-surface-variant block mb-1.5">Client name *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="e.g. Acme Studio"
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label className="text-xs text-on-surface-variant block mb-1.5">Email (optional)</label>
          <input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="client@example.com"
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
          />
        </div>

        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Payment terms *</label>
          <select
            value={form.payment_type}
            onChange={(e) => set("payment_type", e.target.value)}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
            required
          >
            <option value="">Select payment terms...</option>
            <option value="one_time">One-time project</option>
            <option value="monthly_retainer">Monthly retainer</option>
            <option value="milestone">Milestone based</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Total amount *</label>
          <div className="flex gap-2">
            <select
              value={form.currency}
              onChange={(e) => set("currency", e.target.value)}
              className="bg-surface-container-low rounded-xl px-3 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 font-medium"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              value={form.total_amount}
              onChange={(e) => set("total_amount", e.target.value)}
              placeholder="0.00"
              min="0"
              step="0.01"
              className="flex-1 bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
              required
            />
          </div>
        </div>

        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Start date *</label>
          <input
            type="date"
            value={form.start_date}
            onChange={(e) => set("start_date", e.target.value)}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
        </div>

        <div>
          <label className="text-xs text-on-surface-variant block mb-1.5">Next due date *</label>
          <input
            type="date"
            value={form.next_due_date}
            onChange={(e) => set("next_due_date", e.target.value)}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label className="text-xs text-on-surface-variant block mb-1.5">Notes (optional)</label>
          <textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Project details, special terms..."
            rows={3}
            className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 resize-none placeholder:text-on-surface-variant/50"
          />
        </div>
      </div>

      {error && (
        <p className="text-error text-sm bg-error-container px-4 py-3 rounded-xl">{error}</p>
      )}

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 py-3 rounded-2xl border border-outline-variant text-on-surface-variant font-medium text-sm hover:bg-surface-container-low transition-all"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
        >
          {loading ? "Saving..." : isEdit ? "Save changes" : "Add client"}
        </button>
      </div>
    </form>
  );
}
