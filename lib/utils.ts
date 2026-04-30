import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, isAfter, isBefore, addDays } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(date: string | Date): string {
  return format(new Date(date), "MMM d, yyyy");
}

export function formatDateShort(date: string | Date): string {
  return format(new Date(date), "MMM d");
}

export type PaymentStatus = "paid_up" | "overdue" | "due_soon" | "partial";

export function getStatus(
  totalAmount: number,
  collected: number,
  nextDueDate: string
): PaymentStatus {
  const balance = totalAmount - collected;
  if (balance <= 0) return "paid_up";
  const due = new Date(nextDueDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (isBefore(due, today)) return "overdue";
  if (isBefore(due, addDays(today, 7))) return "due_soon";
  if (collected > 0) return "partial";
  return "due_soon";
}

export const STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  paid_up: {
    label: "Paid Up",
    bg: "bg-secondary-container",
    text: "text-on-secondary-container",
    dot: "bg-secondary",
  },
  overdue: {
    label: "Overdue",
    bg: "bg-error-container",
    text: "text-on-error-container",
    dot: "bg-error",
  },
  due_soon: {
    label: "Due Soon",
    bg: "bg-primary-fixed",
    text: "text-on-primary-fixed",
    dot: "bg-primary",
  },
  partial: {
    label: "Partial",
    bg: "bg-tertiary-fixed",
    text: "text-on-tertiary-fixed",
    dot: "bg-tertiary",
  },
};

export const SAMPLE_CLIENTS = [
  {
    name: "Highline Studio",
    email: "hello@highline.co",
    payment_type: "milestone" as const,
    total_amount: 12000,
    start_date: "2026-01-15",
    next_due_date: "2026-04-20",
    notes: "Brand identity project. 3 milestones.",
    is_sample: true,
  },
  {
    name: "Vanguard Network",
    email: "billing@vanguard.io",
    payment_type: "monthly_retainer" as const,
    total_amount: 3600,
    start_date: "2026-01-01",
    next_due_date: "2026-04-01",
    notes: "Monthly maintenance retainer.",
    is_sample: true,
  },
  {
    name: "Aura Realty",
    email: null,
    payment_type: "one_time" as const,
    total_amount: 6800,
    start_date: "2026-03-01",
    next_due_date: "2026-04-27",
    notes: "Full website redesign and development.",
    is_sample: true,
  },
];

export const SAMPLE_PAYMENTS = [
  // Highline Studio
  { clientIndex: 0, amount: 4000, paid_on: "2026-01-20", method: "bank_transfer" as const, note: "Milestone 1" },
  { clientIndex: 0, amount: 4000, paid_on: "2026-02-28", method: "bank_transfer" as const, note: "Milestone 2" },
  // Vanguard Network
  { clientIndex: 1, amount: 1200, paid_on: "2026-01-05", method: "card" as const, note: "January retainer" },
  { clientIndex: 1, amount: 1200, paid_on: "2026-02-03", method: "card" as const, note: "February retainer" },
  { clientIndex: 1, amount: 1200, paid_on: "2026-03-04", method: "card" as const, note: "March retainer" },
  // Aura Realty — no payments yet (overdue)
];
