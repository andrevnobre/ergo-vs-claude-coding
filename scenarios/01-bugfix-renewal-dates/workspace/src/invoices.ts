import { nextRenewal, renewalSchedule, type Subscription } from "./schedule.ts";

export interface UpcomingInvoice {
  subscriptionId: string;
  date: string;
  amountCents: number;
}

/** Invoices that will be issued for a subscription, starting from the next renewal after `today`. */
export function upcomingInvoices(sub: Subscription, today: string, count: number): UpcomingInvoice[] {
  const next = nextRenewal(sub, today);
  const all = renewalSchedule(sub, 1000);
  const start = all.indexOf(next);
  return all.slice(start, start + count).map((date) => ({
    subscriptionId: sub.id,
    date,
    amountCents: sub.priceCents,
  }));
}

export function formatAmount(cents: number): string {
  return `€${(cents / 100).toFixed(2)}`;
}
