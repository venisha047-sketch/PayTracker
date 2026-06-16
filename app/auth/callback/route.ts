import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SAMPLE_CLIENTS, SAMPLE_PAYMENTS } from "@/lib/utils";

function getSafeNextPath(url: URL) {
  const requestedNext = url.searchParams.get("next") ?? "/dashboard";
  return requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/dashboard";
}

async function ensureAccountReady(supabase: SupabaseClient, user: User) {
  const businessName =
    typeof user.user_metadata?.business_name === "string"
      ? user.user_metadata.business_name.trim()
      : "";

  await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email ?? "",
    business_name: businessName,
    currency: "USD",
  });

  const { data: existingClients } = await supabase
    .from("clients")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);

  if (existingClients?.length) return;

  const { data: insertedClients } = await supabase
    .from("clients")
    .insert(SAMPLE_CLIENTS.map((client) => ({ ...client, user_id: user.id })))
    .select("id");

  if (!insertedClients?.length) return;

  await supabase.from("payments").insert(
    SAMPLE_PAYMENTS.map((payment) => ({
      client_id: insertedClients[payment.clientIndex]?.id,
      user_id: user.id,
      amount: payment.amount,
      paid_on: payment.paid_on,
      method: payment.method,
      note: payment.note,
    })).filter((payment) => payment.client_id)
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = getSafeNextPath(url);

  if (code) {
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && next !== "/auth/reset") {
        await ensureAccountReady(supabase, user);
      }

      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  return NextResponse.redirect(new URL("/auth?error=auth_error", url.origin));
}
