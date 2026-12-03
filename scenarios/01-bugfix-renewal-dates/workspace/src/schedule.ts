export type Interval = "monthly" | "yearly";

export interface Subscription {
  id: string;
  /** First billing date, ISO format YYYY-MM-DD (UTC). */
  startDate: string;
  interval: Interval;
  /** Price per period, in cents. */
  priceCents: number;
}

function parse(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function format(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Adds one billing interval to a date. */
export function addInterval(date: string, interval: Interval): string {
  const d = parse(date);
  if (interval === "monthly") {
    d.setUTCMonth(d.getUTCMonth() + 1);
  } else {
    d.setUTCFullYear(d.getUTCFullYear() + 1);
  }
  return format(d);
}

/** The next `count` renewal dates after the start date. */
export function renewalSchedule(sub: Subscription, count: number): string[] {
  const dates: string[] = [];
  let current = sub.startDate;
  for (let i = 0; i < count; i++) {
    current = addInterval(current, sub.interval);
    dates.push(current);
  }
  return dates;
}

/** The first renewal date strictly after `today`. */
export function nextRenewal(sub: Subscription, today: string): string {
  let current = sub.startDate;
  while (current <= today) {
    current = addInterval(current, sub.interval);
  }
  return current;
}
