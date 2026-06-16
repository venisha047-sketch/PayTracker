import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/settings/settings-form";
import { GuestSettings } from "@/components/guest/guest-settings";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <GuestSettings />;

  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name, currency")
    .eq("id", user.id)
    .single();

  return (
    <div className="px-6 md:px-12 py-8 max-w-2xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Settings</h3>
      <p className="text-on-surface-variant text-sm mb-8">Manage your account and preferences.</p>
      <SettingsForm
        email={user.email || ""}
        businessName={profile?.business_name || ""}
        currency={profile?.currency || "USD"}
        userId={user.id}
      />
    </div>
  );
}
