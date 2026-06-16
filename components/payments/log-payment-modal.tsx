"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addGuestPayment, listGuestClients } from "@/lib/guest-ledger";

type Client = { id: string; name: string };

export function LogPaymentModal({
  currency,
  prefilledClientId,
  onClose,
  onSuccess,
}: {
  currency: string;
  prefilledClientId?: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [form, setForm] = useState({
    client_id: prefilledClientId || "",
    amount: "",
    paid_on: new Date().toISOString().split("T")[0],
    method: "bank_transfer",
    note: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    async function loadClients() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setClients(listGuestClients().map((client) => ({ id: client.id, name: client.name })));
        return;
      }
      const { data } = await supabase
        .from("clients")
        .select("id, name")
        .eq("user_id", user.id)
        .eq("archived", false)
        .order("name");
      setClients(data || []);
    }
    loadClients();
  }, []);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        addGuestPayment({
          client_id: form.client_id,
          amount: parseFloat(form.amount),
          paid_on: form.paid_on,
          method: form.method,
          note: form.note || null,
        });
        setSuccess(true);
        setTimeout(() => { onSuccess(); }, 1200);
        return;
      }
      const { error } = await supabase.from("payments").insert({
        client_id: form.client_id,
        user_id: user.id,
        amount: parseFloat(form.amount),
        paid_on: form.paid_on,
        method: form.method,
        note: form.note || null,
      });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => { onSuccess(); }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to log payment");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 z-[100] flex items-end sm:items-center justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl p-8 w-full max-w-md shadow-2xl">
        {success ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-primary-fixed rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path className="checkmark-path" strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="font-headline text-2xl text-on-surface">Payment logged!</p>
            <p className="text-on-surface-variant text-sm mt-1">Your ledger has been updated.</p>
          </div>
        ) : (
          <>
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-headline text-2xl text-on-surface">Log payment</h3>
              <button onClick={onClose} className="p-1 rounded-full hover:bg-surface-container-low transition-colors">
                <span className="material-symbols-outlined text-on-surface-variant">close</span>
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!prefilledClientId && (
                <div>
                  <label className="text-xs text-on-surface-variant block mb-1.5">Client *</label>
                  <select
                    value={form.client_id}
                    onChange={(e) => set("client_id", e.target.value)}
                    className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                    required
                  >
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-on-surface-variant block mb-1.5">Amount ({currency}) *</label>
                  <input
                    type="number"
                    value={form.amount}
                    onChange={(e) => set("amount", e.target.value)}
                    placeholder="0.00"
                    min="0.01"
                    step="0.01"
                    className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-on-surface-variant block mb-1.5">Date *</label>
                  <input
                    type="date"
                    value={form.paid_on}
                    onChange={(e) => set("paid_on", e.target.value)}
                    className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant block mb-1.5">Method *</label>
                <select
                  value={form.method}
                  onChange={(e) => set("method", e.target.value)}
                  className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="card">Card</option>
                  <option value="cash">Cash</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant block mb-1.5">Note (optional)</label>
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) => set("note", e.target.value)}
                  placeholder="e.g. Invoice #42, Milestone 2..."
                  className="w-full bg-surface-container-low rounded-xl px-4 py-3 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-on-surface-variant/50"
                />
              </div>
              {error && <p className="text-error text-sm bg-error-container px-4 py-3 rounded-xl">{error}</p>}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-3 rounded-2xl border border-outline-variant text-on-surface-variant font-medium text-sm hover:bg-surface-container-low transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-primary text-on-primary py-3 rounded-2xl font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-60"
                >
                  {loading ? "Logging..." : "Log payment"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
