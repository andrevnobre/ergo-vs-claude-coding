import { test } from "node:test";
import assert from "node:assert/strict";
import { nextRenewal, renewalSchedule } from "../src/schedule.ts";
import { formatAmount, upcomingInvoices } from "../src/invoices.ts";

const mid = { id: "sub_1", startDate: "2026-01-15", interval: "monthly" as const, priceCents: 1999 };

test("monthly schedule on a mid-month day", () => {
  assert.deepEqual(renewalSchedule(mid, 3), ["2026-02-15", "2026-03-15", "2026-04-15"]);
});

test("yearly schedule", () => {
  const sub = { ...mid, interval: "yearly" as const };
  assert.deepEqual(renewalSchedule(sub, 2), ["2027-01-15", "2028-01-15"]);
});

test("next renewal is strictly after today", () => {
  assert.equal(nextRenewal(mid, "2026-03-15"), "2026-04-15");
  assert.equal(nextRenewal(mid, "2026-03-14"), "2026-03-15");
});

test("upcoming invoices", () => {
  assert.deepEqual(upcomingInvoices(mid, "2026-02-20", 2), [
    { subscriptionId: "sub_1", date: "2026-03-15", amountCents: 1999 },
    { subscriptionId: "sub_1", date: "2026-04-15", amountCents: 1999 },
  ]);
});

test("format amount", () => {
  assert.equal(formatAmount(1999), "€19.99");
});
