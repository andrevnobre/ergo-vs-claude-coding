import { test } from "node:test";
import assert from "node:assert/strict";
import { Db } from "../src/db.ts";
import { NotFoundError, ValidationError } from "../src/errors.ts";
import { createUser, deactivateUser, getUser, listActiveUsers } from "../src/users.ts";
import { createOrder, listOrdersForUser } from "../src/orders.ts";
import { createInvoice } from "../src/invoices.ts";
import { revenueByUser } from "../src/reports.ts";

// Turns a callback-style call into a promise, for readable tests.
function call<T>(fn: (cb: (err: Error | null, result?: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => fn((err, result) => (err ? reject(err) : resolve(result as T))));
}

async function seed() {
  const db = new Db();
  const ana = await call((cb) => createUser(db, { email: "Ana@Example.com", name: "Ana" }, cb));
  const bruno = await call((cb) => createUser(db, { email: "bruno@example.com", name: "Bruno" }, cb));
  return { db, ana, bruno };
}

test("users: create, get, validation, not found", async () => {
  const { db, ana } = await seed();
  assert.deepEqual(ana, { id: "u1", email: "ana@example.com", name: "Ana", active: true });
  assert.equal((await call((cb) => getUser(db, "u2", cb))).name, "Bruno");
  await assert.rejects(call((cb) => getUser(db, "u9", cb)), NotFoundError);
  await assert.rejects(call((cb) => createUser(db, { email: "nope", name: "X" }, cb)), ValidationError);
  await assert.rejects(call((cb) => createUser(db, { email: "x@y.z", name: "  " }, cb)), ValidationError);
});

test("users: deactivate and list active", async () => {
  const { db } = await seed();
  await call((cb) => createUser(db, { email: "c@example.com", name: "Carla" }, cb));
  await call((cb) => deactivateUser(db, "u2", cb));
  const active = await call<{ id: string }[]>((cb) => listActiveUsers(db, cb));
  assert.deepEqual(active.map((u) => u.id), ["u1", "u3"]);
  await assert.rejects(call((cb) => deactivateUser(db, "u9", cb)), NotFoundError);
});

test("orders: create, totals, validation", async () => {
  const { db } = await seed();
  const order = await call<{ id: string; totalCents: number }>((cb) =>
    createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 2, priceCents: 1250 }, { sku: "B", qty: 1, priceCents: 99 }] }, cb));
  assert.equal(order.id, "o1");
  assert.equal(order.totalCents, 2599);
  await assert.rejects(call((cb) => createOrder(db, { userId: "u1", items: [] }, cb)), ValidationError);
  await assert.rejects(call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 0, priceCents: 1 }] }, cb)), ValidationError);
  await assert.rejects(call((cb) => createOrder(db, { userId: "u9", items: [{ sku: "A", qty: 1, priceCents: 1 }] }, cb)), NotFoundError);
  await call((cb) => deactivateUser(db, "u2", cb));
  await assert.rejects(call((cb) => createOrder(db, { userId: "u2", items: [{ sku: "A", qty: 1, priceCents: 1 }] }, cb)), ValidationError);
});

test("orders: list for user", async () => {
  const { db } = await seed();
  for (let i = 0; i < 3; i++) await call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 100 }] }, cb));
  const orders = await call<{ id: string }[]>((cb) => listOrdersForUser(db, "u1", cb));
  assert.deepEqual(orders.map((o) => o.id), ["o1", "o2", "o3"]);
  await assert.rejects(call((cb) => listOrdersForUser(db, "u9", cb)), NotFoundError);
});

test("invoices: numbering, duplicates, missing order", async () => {
  const { db } = await seed();
  await call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] }, cb));
  await call((cb) => createOrder(db, { userId: "u2", items: [{ sku: "B", qty: 3, priceCents: 200 }] }, cb));
  const i1 = await call((cb) => createInvoice(db, "o1", cb));
  const i2 = await call((cb) => createInvoice(db, "o2", cb));
  assert.deepEqual(i1, { id: "i1", number: "INV-000001", orderId: "o1", email: "ana@example.com", totalCents: 500 });
  assert.equal((i2 as { number: string }).number, "INV-000002");
  await assert.rejects(call((cb) => createInvoice(db, "o1", cb)), ValidationError);
  await assert.rejects(call((cb) => createInvoice(db, "o9", cb)), NotFoundError);
});

test("reports: revenue by user", async () => {
  const { db } = await seed();
  await call((cb) => createUser(db, { email: "c@example.com", name: "Carla" }, cb));
  await call((cb) => createOrder(db, { userId: "u2", items: [{ sku: "A", qty: 1, priceCents: 700 }] }, cb));
  await call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 300 }] }, cb));
  await call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 2, priceCents: 200 }] }, cb));
  assert.deepEqual(await call((cb) => revenueByUser(db, cb)), [
    { userId: "u1", orders: 2, revenueCents: 700 },
    { userId: "u2", orders: 1, revenueCents: 700 },
    { userId: "u3", orders: 0, revenueCents: 0 },
  ]);
  assert.deepEqual(await call((cb) => revenueByUser(new Db(), cb)), []);
});

test("database errors are propagated", async () => {
  const { db } = await seed();
  await call((cb) => createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] }, cb));
  const boom = new Error("connection lost");
  db.failNext = boom;
  await assert.rejects(call((cb) => createInvoice(db, "o1", cb)), (e) => e === boom);
  db.failNext = boom;
  await assert.rejects(call((cb) => revenueByUser(db, cb)), (e) => e === boom);
  db.failNext = boom;
  await assert.rejects(call((cb) => getUser(db, "u1", cb)), (e) => e === boom);
});
