import { test } from "node:test";
import assert from "node:assert/strict";
import { Db } from "../src/db.ts";
import { NotFoundError, ValidationError } from "../src/errors.ts";
import { createUser, deactivateUser, getUser, listActiveUsers } from "../src/users.ts";
import { createOrder, listOrdersForUser } from "../src/orders.ts";
import { createInvoice } from "../src/invoices.ts";
import { revenueByUser } from "../src/reports.ts";

async function seed() {
  const db = new Db();
  const ana = await createUser(db, { email: "Ana@Example.com", name: "Ana" });
  const bruno = await createUser(db, { email: "bruno@example.com", name: "Bruno" });
  return { db, ana, bruno };
}

test("users: create, get, validation, not found", async () => {
  const { db, ana } = await seed();
  assert.deepEqual(ana, { id: "u1", email: "ana@example.com", name: "Ana", active: true });
  assert.equal((await getUser(db, "u2")).name, "Bruno");
  await assert.rejects(getUser(db, "u9"), NotFoundError);
  await assert.rejects(createUser(db, { email: "nope", name: "X" }), ValidationError);
  await assert.rejects(createUser(db, { email: "x@y.z", name: "  " }), ValidationError);
});

test("users: deactivate and list active", async () => {
  const { db } = await seed();
  await createUser(db, { email: "c@example.com", name: "Carla" });
  await deactivateUser(db, "u2");
  const active = await listActiveUsers(db);
  assert.deepEqual(active.map((u) => u.id), ["u1", "u3"]);
  await assert.rejects(deactivateUser(db, "u9"), NotFoundError);
});

test("orders: create, totals, validation", async () => {
  const { db } = await seed();
  const order = await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 2, priceCents: 1250 }, { sku: "B", qty: 1, priceCents: 99 }] });
  assert.equal(order.id, "o1");
  assert.equal(order.totalCents, 2599);
  await assert.rejects(createOrder(db, { userId: "u1", items: [] }), ValidationError);
  await assert.rejects(createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 0, priceCents: 1 }] }), ValidationError);
  await assert.rejects(createOrder(db, { userId: "u9", items: [{ sku: "A", qty: 1, priceCents: 1 }] }), NotFoundError);
  await deactivateUser(db, "u2");
  await assert.rejects(createOrder(db, { userId: "u2", items: [{ sku: "A", qty: 1, priceCents: 1 }] }), ValidationError);
});

test("orders: list for user", async () => {
  const { db } = await seed();
  for (let i = 0; i < 3; i++) await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 100 }] });
  const orders = await listOrdersForUser(db, "u1");
  assert.deepEqual(orders.map((o) => o.id), ["o1", "o2", "o3"]);
  await assert.rejects(listOrdersForUser(db, "u9"), NotFoundError);
});

test("invoices: numbering, duplicates, missing order", async () => {
  const { db } = await seed();
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] });
  await createOrder(db, { userId: "u2", items: [{ sku: "B", qty: 3, priceCents: 200 }] });
  const i1 = await createInvoice(db, "o1");
  const i2 = await createInvoice(db, "o2");
  assert.deepEqual(i1, { id: "i1", number: "INV-000001", orderId: "o1", email: "ana@example.com", totalCents: 500 });
  assert.equal((i2 as { number: string }).number, "INV-000002");
  await assert.rejects(createInvoice(db, "o1"), ValidationError);
  await assert.rejects(createInvoice(db, "o9"), NotFoundError);
});

test("reports: revenue by user", async () => {
  const { db } = await seed();
  await createUser(db, { email: "c@example.com", name: "Carla" });
  await createOrder(db, { userId: "u2", items: [{ sku: "A", qty: 1, priceCents: 700 }] });
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 300 }] });
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 2, priceCents: 200 }] });
  assert.deepEqual(await revenueByUser(db), [
    { userId: "u1", orders: 2, revenueCents: 700 },
    { userId: "u2", orders: 1, revenueCents: 700 },
    { userId: "u3", orders: 0, revenueCents: 0 },
  ]);
  assert.deepEqual(await revenueByUser(new Db()), []);
});

test("database errors are propagated", async () => {
  const { db } = await seed();
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] });
  const boom = new Error("connection lost");
  db.failNext = boom;
  await assert.rejects(createInvoice(db, "o1"), (e) => e === boom);
  db.failNext = boom;
  await assert.rejects(revenueByUser(db), (e) => e === boom);
  db.failNext = boom;
  await assert.rejects(getUser(db, "u1"), (e) => e === boom);
});
