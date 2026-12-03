export type Interval = "monthly" | "yearly";

export interface Subscription {
  id: string;
  /** First billing date, ISO format YYYY-MM-DD (UTC). */
  startDate: string;
  interval: Interval;
  /** Price per period, in cents. */
  priceCents: number;
}

function parse(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y, m, d];
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The n-th renewal date of a subscription, anchored on its start day (clamped to month end). */
export function nthRenewal(sub: Subscription, n: number): string {
  const [y, m, d] = parse(sub.startDate);
  const months = sub.interval === "monthly" ? n : 12 * n;
  const total = (m - 1) + months;
  const year = y + Math.floor(total / 12);
  const month = (total % 12) + 1;
  const day = Math.min(d, daysInMonth(year, month));
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Adds one billing interval to a date (no anchor: clamps to month end). */
export function addInterval(date: string, interval: Interval): string {
  return nthRenewal({ id: "", startDate: date, interval, priceCents: 0 }, 1);
}

export function renewalSchedule(sub: Subscription, count: number): string[] {
  return Array.from({ length: count }, (_, i) => nthRenewal(sub, i + 1));
}

export function nextRenewal(sub: Subscription, today: string): string {
  if (sub.startDate > today) return sub.startDate;
  let n = 1;
  while (nthRenewal(sub, n) <= today) n++;
  return nthRenewal(sub, n);
}
