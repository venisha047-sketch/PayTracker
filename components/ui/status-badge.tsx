import { cn, STATUS_CONFIG, type PaymentStatus } from "@/lib/utils";

export function StatusBadge({ status }: { status: PaymentStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <span className={cn("text-[10px] font-bold uppercase px-2 py-1 rounded-md", config.bg, config.text)}>
      {config.label}
    </span>
  );
}
