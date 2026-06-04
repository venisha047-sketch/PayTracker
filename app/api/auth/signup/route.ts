import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SAMPLE_CLIENTS, SAMPLE_PAYMENTS } from "@/lib/utils";

export async function POST(request: Request) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Server sign-up is not configured yet." },
      { status: 500 }
    );
  }

  const { email, password, businessName } = await request.json();

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      business_name: businessName || "",
    },
  });

  if (error) {
    const message = error.message.includes("already")
      ? "An account with this email already exists. Sign in instead."
      : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const user = data.user;
  if (!user) {
    return NextResponse.json(
      { error: "Could not create account. Please try again." },
      { status: 500 }
    );
  }

  await admin.from("profiles").upsert({
    id: user.id,
    email,
    business_name: businessName || "",
    currency: "USD",
  });

  const { data: existingClients } = await admin
    .from("clients")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);

  if (!existingClients?.length) {
    const { data: insertedClients } = await admin
      .from("clients")
      .insert(SAMPLE_CLIENTS.map((client) => ({ ...client, user_id: user.id })))
      .select("id");

    if (insertedClients?.length) {
      await admin.from("payments").insert(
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
  }

  return NextResponse.json({ ok: true });
}
