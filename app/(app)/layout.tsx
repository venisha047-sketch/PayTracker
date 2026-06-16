import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/nav/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("business_name, currency")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  if (user && !profile) redirect("/auth");

  return (
    <AppShell
      businessName={profile?.business_name || (user ? "My Business" : "Guest Ledger")}
      currency={profile?.currency || "USD"}
      isGuest={!user}
    >
      {children}
    </AppShell>
  );
}
