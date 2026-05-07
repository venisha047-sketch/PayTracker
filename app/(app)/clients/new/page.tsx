import { ClientForm } from "@/components/clients/client-form";

export default function NewClientPage() {
  return (
    <div className="px-6 md:px-12 py-8 max-w-2xl">
      <h3 className="font-headline text-3xl text-on-surface mb-2">Add client</h3>
      <p className="text-on-surface-variant text-sm mb-8">Add a new client and set their payment terms.</p>
      <ClientForm />
    </div>
  );
}
