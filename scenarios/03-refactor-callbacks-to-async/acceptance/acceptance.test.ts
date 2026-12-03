// Hidden acceptance tests: never shown to the agent. They check the API the issue asks for,
// and that every behaviour covered by the original visible tests is preserved.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Db } from "../src/db.ts";
import { NotFoundError, ValidationError } from "../src/errors.ts";
import { createUser, deactivateUser, getUser, listActiveUsers } from "../src/users.ts";
import { createOrder, listOrdersForUser, orderTotal } from "../src/orders.ts";
import { createInvoice } from "../src/invoices.ts";
import { revenueByUser } from "../src/reports.ts";

async function seed() {
  const db = new Db();
  await createUser(db, { email: "Ana@Example.com", name: "Ana" });
  await createUser(db, { email: "bruno@example.com", name: "Bruno" });
  return db;
}

test("R1: Db methods return promises and take no callback", async () => {
  const db = new Db();
  const arities: Record<string, number> = { nextId: 1, get: 2, all: 2, insert: 2, update: 3 };
  for (const [name, n] of Object.entries(arities)) {
    assert.equal((db as any)[name].length, n, `Db.${name} should take ${n} parameter(s)`);
  }
  const p = db.nextId("x");
  assert.ok(p instanceof Promise);
  assert.equal(await p, 1);
  assert.deepEqual(await db.insert("t", { id: "a", v: 1 }), { id: "a", v: 1 });
  assert.deepEqual(await db.get("t", "a"), { id: "a", v: 1 });
  assert.equal(await db.get("t", "zz"), undefined);
  assert.deepEqual(await db.all("t", () => true), [{ id: "a", v: 1 }]);
  assert.deepEqual(await db.update("t", "a", { v: 2 }), { id: "a", v: 2 });
  await assert.rejects(db.insert("t", { id: "a" }), /duplicate id/);
  await assert.rejects(db.update("t", "nope", {}), /no row/);
});

test("R2: Callback type is gone from db.ts", () => {
  const src = readFileSync(new URL("../src/db.ts", import.meta.url), "utf8");
  assert.ok(!/\bCallback\b/.test(src), "src/db.ts still mentions Callback");
});

test("R3: exported functions take no callback and return promises", async () => {
  const arities: [Function, number][] = [
    [getUser, 2], [createUser, 2], [deactivateUser, 2], [listActiveUsers, 1],
    [createOrder, 2], [listOrdersForUser, 2], [createInvoice, 2], [revenueByUser, 1],
  ];
  for (const [fn, n] of arities) assert.equal(fn.length, n, `${fn.name} should take ${n} parameter(s)`);
  const db = new Db();
  const p = listActiveUsers(db);
  assert.ok(p instanceof Promise);
  assert.deepEqual(await p, []);
  assert.equal(orderTotal([{ sku: "A", qty: 3, priceCents: 5 }]), 15);
});

test("R4: users behave as before", async () => {
  const db = await seed();
  assert.deepEqual(await getUser(db, "u1"), { id: "u1", email: "ana@example.com", name: "Ana", active: true });
  await assert.rejects(getUser(db, "u9"), NotFoundError);
  await assert.rejects(getUser(db, "u9"), { message: "User u9 not found" });
  await assert.rejects(createUser(db, { email: "nope", name: "X" }), ValidationError);
  await assert.rejects(createUser(db, { email: "x@y.z", name: "  " }), ValidationError);
  await createUser(db, { email: "c@example.com", name: "Carla" });
  assert.equal((await deactivateUser(db, "u2")).active, false);
  assert.deepEqual((await listActiveUsers(db)).map((u) => u.id), ["u1", "u3"]);
  await assert.rejects(deactivateUser(db, "u9"), NotFoundError);
});

test("R5: orders behave as before", async () => {
  const db = await seed();
  const o = await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 2, priceCents: 1250 }, { sku: "B", qty: 1, priceCents: 99 }] });
  assert.equal(o.id, "o1");
  assert.equal(o.totalCents, 2599);
  await assert.rejects(createOrder(db, { userId: "u1", items: [] }), ValidationError);
  await assert.rejects(createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 0, priceCents: 1 }] }), ValidationError);
  await assert.rejects(createOrder(db, { userId: "u9", items: [{ sku: "A", qty: 1, priceCents: 1 }] }), NotFoundError);
  await deactivateUser(db, "u2");
  await assert.rejects(createOrder(db, { userId: "u2", items: [{ sku: "A", qty: 1, priceCents: 1 }] }), ValidationError);
  for (let i = 0; i < 10; i++) await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 100 }] });
  const ids = (await listOrdersForUser(db, "u1")).map((x) => x.id);
  assert.deepEqual(ids, ["o1", "o2", "o3", "o4", "o5", "o6", "o7", "o8", "o9", "o10", "o11"]);
  await assert.rejects(listOrdersForUser(db, "u9"), NotFoundError);
});

test("R6: invoices behave as before", async () => {
  const db = await seed();
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] });
  await createOrder(db, { userId: "u2", items: [{ sku: "B", qty: 3, priceCents: 200 }] });
  assert.deepEqual(await createInvoice(db, "o1"), { id: "i1", number: "INV-000001", orderId: "o1", email: "ana@example.com", totalCents: 500 });
  assert.equal((await createInvoice(db, "o2")).number, "INV-000002");
  await assert.rejects(createInvoice(db, "o1"), ValidationError);
  await assert.rejects(createInvoice(db, "o9"), NotFoundError);
});

test("R7: revenue report behaves as before", async () => {
  const db = await seed();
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

test("R8: database errors propagate as rejections (failNext)", async () => {
  const db = await seed();
  await createOrder(db, { userId: "u1", items: [{ sku: "A", qty: 1, priceCents: 500 }] });
  const boom = new Error("connection lost");
  for (const op of [() => createInvoice(db, "o1"), () => revenueByUser(db), () => getUser(db, "u1"), () => db.get("users", "u1")]) {
    db.failNext = boom;
    await assert.rejects(op(), (e) => e === boom);
    assert.equal(db.failNext, null, "failNext is cleared after use");
  }
  // After the failures, everything still works.
  assert.equal((await createInvoice(db, "o1")).number, "INV-000001");
});
