import { createClient } from "@/lib/supabase/server";
import { ClientForm } from "@/components/clients/client-form";
import { notFound } from "next/navigation";
import { GuestEditClient } from "@/components/guest/guest-edit-client";

export const dynamic = "force-dynamic";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <GuestEditClient clientId={id} />;

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!client) notFound();

  return (
    <div className="px-6 md:px-12 py-8 max-w-2xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Edit client</h3>
      <p className="text-on-surface-variant text-sm mb-8">Update {client.name}&apos;s payment details.</p>
      <ClientForm client={client} />
    </div>
  );
}
