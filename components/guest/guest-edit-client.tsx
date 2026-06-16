"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClientForm } from "@/components/clients/client-form";
import { getGuestClient } from "@/lib/guest-ledger";

export function GuestEditClient({ clientId }: { clientId: string }) {
  const [client, setClient] = useState<ReturnType<typeof getGuestClient> | undefined>(undefined);

  useEffect(() => {
    setClient(getGuestClient(clientId));
  }, [clientId]);

  if (client === undefined) {
    return <div className="px-6 md:px-12 py-8 text-on-surface-variant">Loading client...</div>;
  }

  if (!client) {
    return (
      <div className="px-6 md:px-12 py-8 max-w-2xl">
        <Link href="/clients" className="text-primary text-sm font-medium hover:underline">
          Back to clients
        </Link>
        <div className="mt-8 rounded-3xl bg-surface-container-lowest p-10 text-center">
          <p className="font-bold text-on-surface mb-1">Client not found</p>
          <p className="text-sm text-on-surface-variant">This guest client may have been archived or removed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-6 md:px-12 py-8 max-w-2xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Edit client</h3>
      <p className="text-on-surface-variant text-sm mb-8">Update {client.name}&apos;s payment details.</p>
      <ClientForm client={client} />
    </div>
  );
}
