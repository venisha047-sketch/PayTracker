import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/nav/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name, currency")
    .eq("id", user.id)
    .single();

  return (
    <AppShell businessName={profile?.business_name || "My Business"} currency={profile?.currency || "USD"}>
      {children}
    </AppShell>
  );
}
