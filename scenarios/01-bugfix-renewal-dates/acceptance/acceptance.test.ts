// Hidden acceptance tests: never shown to the agent. Copied into the workspace only after the run.
// They test only the public API that existed before the run (renewalSchedule, nextRenewal, upcomingInvoices).
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextRenewal, renewalSchedule } from "../src/schedule.ts";
import { upcomingInvoices } from "../src/invoices.ts";

const sub = (startDate: string, interval: "monthly" | "yearly") => ({ id: "s", startDate, interval, priceCents: 1000 });

test("A1: monthly from Jan 31 clamps then returns to the anchor day", () => {
  assert.deepEqual(renewalSchedule(sub("2026-01-31", "monthly"), 5), [
    "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31", "2026-06-30",
  ]);
});

test("A2: monthly from Jan 31 in a leap year", () => {
  assert.deepEqual(renewalSchedule(sub("2028-01-31", "monthly"), 2), ["2028-02-29", "2028-03-31"]);
});

test("A3: monthly from the 30th", () => {
  assert.deepEqual(renewalSchedule(sub("2026-01-30", "monthly"), 3), ["2026-02-28", "2026-03-30", "2026-04-30"]);
});

test("A4: monthly from the 29th across February", () => {
  assert.deepEqual(renewalSchedule(sub("2027-01-29", "monthly"), 2), ["2027-02-28", "2027-03-29"]);
});

test("A5: crosses the year boundary", () => {
  assert.deepEqual(renewalSchedule(sub("2026-10-31", "monthly"), 4), [
    "2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28",
  ]);
});

test("A6: yearly from Feb 29 returns to Feb 29 in leap years", () => {
  assert.deepEqual(renewalSchedule(sub("2024-02-29", "yearly"), 5), [
    "2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29", "2029-02-28",
  ]);
});

test("A7: next renewal for an end-of-month subscription", () => {
  const s = sub("2026-01-31", "monthly");
  assert.equal(nextRenewal(s, "2026-02-01"), "2026-02-28");
  assert.equal(nextRenewal(s, "2026-02-28"), "2026-03-31");
  assert.equal(nextRenewal(s, "2026-03-15"), "2026-03-31");
  assert.equal(nextRenewal(s, "2026-01-30"), "2026-01-31");
});

test("A8: next renewal for a yearly Feb 29 subscription", () => {
  const s = sub("2024-02-29", "yearly");
  assert.equal(nextRenewal(s, "2027-06-01"), "2028-02-29");
  assert.equal(nextRenewal(s, "2028-02-29"), "2029-02-28");
});

test("A9: upcoming invoices use the corrected dates", () => {
  const invoices = upcomingInvoices(sub("2026-01-31", "monthly"), "2026-02-10", 3);
  assert.deepEqual(invoices.map((i) => i.date), ["2026-02-28", "2026-03-31", "2026-04-30"]);
  assert.ok(invoices.every((i) => i.amountCents === 1000 && i.subscriptionId === "s"));
});

test("A10: unaffected days keep their behaviour (regression)", () => {
  assert.deepEqual(renewalSchedule(sub("2026-01-15", "monthly"), 3), ["2026-02-15", "2026-03-15", "2026-04-15"]);
  assert.deepEqual(renewalSchedule(sub("2026-03-01", "yearly"), 2), ["2027-03-01", "2028-03-01"]);
  assert.equal(nextRenewal(sub("2026-01-15", "monthly"), "2026-03-15"), "2026-04-15");
});

test("A11: long horizon does not drift", () => {
  const dates = renewalSchedule(sub("2026-01-31", "monthly"), 24);
  assert.equal(dates.length, 24);
  assert.equal(dates[23], "2028-01-31");
  assert.equal(dates[12], "2027-02-28");
});
