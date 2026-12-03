import { test } from "node:test";
import assert from "node:assert/strict";
import { checkout, DiscountError, DiscountRegistry, quote } from "../src/discounts.ts";

const cart = { lines: [{ sku: "A", qty: 2, priceCents: 2500 }] };
const future = new Date("2030-01-01T00:00:00Z");
const now = new Date("2026-06-01T12:00:00Z");

test("percent discount", () => {
  const r = new DiscountRegistry();
  r.add({ code: "SUMMER10", type: "percent", value: 10, expiresAt: future, maxUses: 100, uses: 0 });
  assert.deepEqual(quote(cart, r, "SUMMER10", now), { subtotalCents: 5000, discountCents: 500, totalCents: 4500 });
});

test("fixed discount", () => {
  const r = new DiscountRegistry();
  r.add({ code: "WELCOME", type: "fixed", value: 1000, expiresAt: future, maxUses: 1, uses: 0 });
  assert.equal(quote(cart, r, "WELCOME", now).totalCents, 4000);
});

test("unknown code", () => {
  assert.throws(() => quote(cart, new DiscountRegistry(), "NOPE", now), DiscountError);
});

test("checkout charges the discounted total", async () => {
  const r = new DiscountRegistry();
  r.add({ code: "SUMMER10", type: "percent", value: 10, expiresAt: future, maxUses: 100, uses: 0 });
  const charged: number[] = [];
  await checkout(cart, r, "SUMMER10", now, async (c) => { charged.push(c); });
  assert.deepEqual(charged, [4500]);
});
