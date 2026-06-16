import { SAMPLE_CLIENTS, SAMPLE_PAYMENTS } from "@/lib/utils";
import type { SupabaseClient } from "@supabase/supabase-js";

const STORAGE_KEY = "paytrack_guest_ledger_v1";
const PAYMENT_TYPES = new Set(["one_time", "monthly_retainer", "milestone"]);

export type GuestPayment = {
  id: string;
  client_id: string;
  user_id: string;
  amount: number;
  paid_on: string;
  method: string;
  note: string | null;
  created_at: string;
};

export type GuestClient = {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  payment_type: string;
  total_amount: number;
  currency: string;
  start_date: string;
  next_due_date: string;
  notes: string | null;
  archived: boolean;
  is_sample: boolean;
  created_at: string;
};

export type GuestLedger = {
  profile: {
    business_name: string;
    currency: string;
  };
  clients: GuestClient[];
  payments: GuestPayment[];
};

export type GuestClientInput = Omit<
  GuestClient,
  "id" | "user_id" | "archived" | "is_sample" | "created_at"
>;

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function createId(prefix: string) {
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

function createSeedLedger(): GuestLedger {
  const now = new Date().toISOString();
  const clients = SAMPLE_CLIENTS.map((client, index) => ({
    ...client,
    id: `guest-client-${index + 1}`,
    user_id: "guest",
    email: client.email ?? null,
    currency: "USD",
    archived: false,
    created_at: now,
  }));

  const payments = SAMPLE_PAYMENTS.map((payment, index) => ({
    id: `guest-payment-${index + 1}`,
    client_id: clients[payment.clientIndex]?.id,
    user_id: "guest",
    amount: payment.amount,
    paid_on: payment.paid_on,
    method: payment.method,
    note: payment.note,
    created_at: now,
  })).filter((payment) => payment.client_id);

  return {
    profile: {
      business_name: "Guest Ledger",
      currency: "USD",
    },
    clients,
    payments,
  };
}

export function readGuestLedger(): GuestLedger {
  if (!canUseStorage()) return createSeedLedger();

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    const seeded = createSeedLedger();
    writeGuestLedger(seeded);
    return seeded;
  }

  try {
    const parsed = JSON.parse(stored) as GuestLedger;
    return {
      profile: {
        business_name: parsed.profile?.business_name || "Guest Ledger",
        currency: parsed.profile?.currency || "USD",
      },
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
    };
  } catch {
    const seeded = createSeedLedger();
    writeGuestLedger(seeded);
    return seeded;
  }
}

export function writeGuestLedger(ledger: GuestLedger) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  window.dispatchEvent(new Event("paytrack:guest-ledger-updated"));
}

export function clearGuestLedger() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event("paytrack:guest-ledger-updated"));
}

export function listGuestClients(includeArchived = false) {
  const ledger = readGuestLedger();
  return ledger.clients
    .filter((client) => includeArchived || !client.archived)
    .map((client) => ({
      ...client,
      payments: ledger.payments.filter((payment) => payment.client_id === client.id),
    }));
}

export function getGuestClient(clientId: string) {
  const ledger = readGuestLedger();
  const client = ledger.clients.find((item) => item.id === clientId && !item.archived);
  if (!client) return null;

  return {
    ...client,
    payments: ledger.payments
      .filter((payment) => payment.client_id === client.id)
      .sort((a, b) => b.paid_on.localeCompare(a.paid_on)),
  };
}

export function saveGuestClient(input: GuestClientInput, clientId?: string) {
  const ledger = readGuestLedger();
  const now = new Date().toISOString();

  if (clientId) {
    ledger.clients = ledger.clients.map((client) =>
      client.id === clientId
        ? {
            ...client,
            ...input,
            is_sample: false,
          }
        : client
    );
    writeGuestLedger(ledger);
    return clientId;
  }

  const id = createId("guest-client");
  ledger.clients.push({
    ...input,
    id,
    user_id: "guest",
    archived: false,
    is_sample: false,
    created_at: now,
  });
  writeGuestLedger(ledger);
  return id;
}

export function archiveGuestClient(clientId: string) {
  const ledger = readGuestLedger();
  ledger.clients = ledger.clients.map((client) =>
    client.id === clientId ? { ...client, archived: true } : client
  );
  writeGuestLedger(ledger);
}

export function addGuestPayment(input: Omit<GuestPayment, "id" | "user_id" | "created_at">) {
  const ledger = readGuestLedger();
  ledger.payments.push({
    ...input,
    id: createId("guest-payment"),
    user_id: "guest",
    amount: Number(input.amount),
    note: input.note || null,
    created_at: new Date().toISOString(),
  });
  writeGuestLedger(ledger);
}

export function clearGuestSampleData() {
  const ledger = readGuestLedger();
  const sampleClientIds = new Set(
    ledger.clients.filter((client) => client.is_sample).map((client) => client.id)
  );
  ledger.clients = ledger.clients.filter((client) => !sampleClientIds.has(client.id));
  ledger.payments = ledger.payments.filter((payment) => !sampleClientIds.has(payment.client_id));
  writeGuestLedger(ledger);
}

export function hasGuestLedgerData() {
  if (!canUseStorage()) return false;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return false;

  const ledger = readGuestLedger();
  return ledger.clients.length > 0 || ledger.payments.length > 0;
}

export async function migrateGuestLedgerToSupabase(
  supabase: SupabaseClient,
  userId: string
) {
  if (!hasGuestLedgerData()) return { migrated: false };

  const ledger = readGuestLedger();
  if (!ledger.clients.length) return { migrated: false };

  await supabase.from("clients").delete().eq("user_id", userId).eq("is_sample", true);

  await supabase
    .from("profiles")
    .update({
      business_name: ledger.profile.business_name,
      currency: ledger.profile.currency,
    })
    .eq("id", userId);

  const clientsToInsert = ledger.clients.map((client) => ({
    user_id: userId,
    name: client.name,
    email: client.email,
    payment_type: PAYMENT_TYPES.has(client.payment_type) ? client.payment_type : "one_time",
    total_amount: client.total_amount,
    currency: client.currency,
    start_date: client.start_date,
    next_due_date: client.next_due_date,
    notes: client.notes,
    archived: client.archived,
    is_sample: client.is_sample,
  }));

  const { data: insertedClients, error: clientError } = await supabase
    .from("clients")
    .insert(clientsToInsert)
    .select("id");

  if (clientError) throw clientError;
  if (!insertedClients?.length) return { migrated: false };

  const clientIdMap = new Map(
    ledger.clients.map((client, index) => [client.id, insertedClients[index]?.id])
  );
  const paymentsToInsert = ledger.payments
    .map((payment) => ({
      client_id: clientIdMap.get(payment.client_id),
      user_id: userId,
      amount: payment.amount,
      paid_on: payment.paid_on,
      method: payment.method,
      note: payment.note,
    }))
    .filter((payment) => payment.client_id);

  if (paymentsToInsert.length) {
    const { error: paymentError } = await supabase.from("payments").insert(paymentsToInsert);
    if (paymentError) throw paymentError;
  }

  clearGuestLedger();
  return { migrated: true };
}
