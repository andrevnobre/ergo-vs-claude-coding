import { test } from "node:test";
import assert from "node:assert/strict";
import { cartSubtotal } from "../src/cart.ts";

test("subtotal", () => {
  assert.equal(cartSubtotal({ lines: [] }), 0);
  assert.equal(cartSubtotal({ lines: [{ sku: "A", qty: 2, priceCents: 1999 }, { sku: "B", qty: 1, priceCents: 1 }] }), 3999);
});
