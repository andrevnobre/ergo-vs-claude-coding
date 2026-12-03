// Hidden acceptance tests: never shown to the agent. They only check what the issue specifies
// and the behaviour already covered by the visible tests.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.ts";
import { TaskStore } from "../src/store.ts";

type T = { id: string; title: string; status: string; assignee: string | null; createdAt: string };

async function withServer(store: TaskStore, fn: (get: (q: string) => Promise<{ status: number; body: any }>) => Promise<void>) {
  const server = createApp(store);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  const get = async (q: string) => {
    const res = await fetch(`http://127.0.0.1:${port}/tasks${q}`);
    return { status: res.status, body: await res.json() };
  };
  try { await fn(get); } finally { await new Promise((r) => server.close(r)); }
}

const ts = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();

function seed(n: number, f: (i: number) => Partial<T> = () => ({})) {
  const store = new TaskStore();
  for (let i = 0; i < n; i++) store.add({ title: `task ${i}`, createdAt: ts(i), ...(f(i) as object) });
  return store;
}

async function walk(get: (q: string) => Promise<{ status: number; body: any }>, query: string, limit: number) {
  const seen: T[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 100; page++) {
    const sep = query ? "&" : "";
    const res = await get(`?${query}${sep}limit=${limit}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    assert.equal(res.status, 200);
    seen.push(...res.body.items);
    cursor = res.body.nextCursor;
    if (cursor === null) return seen;
  }
  throw new Error("pagination did not terminate");
}

test("B1: default response shape and default limit of 20", async () => {
  await withServer(seed(25), async (get) => {
    const { status, body } = await get("");
    assert.equal(status, 200);
    assert.equal(body.items.length, 20);
    assert.equal(typeof body.nextCursor, "string");
    assert.deepEqual(body.items.map((t: T) => t.title), Array.from({ length: 20 }, (_, i) => `task ${i}`));
  });
});

test("B2: nextCursor is null when everything fits in one page", async () => {
  await withServer(seed(3), async (get) => {
    const { body } = await get("");
    assert.equal(body.items.length, 3);
    assert.equal(body.nextCursor, null);
  });
});

test("B3: walking all pages returns every task once, in order", async () => {
  await withServer(seed(45), async (get) => {
    const all = await walk(get, "", 10);
    assert.deepEqual(all.map((t) => t.title), Array.from({ length: 45 }, (_, i) => `task ${i}`));
  });
});

test("B4: last page is exactly full -> nextCursor null on it", async () => {
  await withServer(seed(20), async (get) => {
    const p1 = await get("?limit=10");
    assert.equal(p1.body.items.length, 10);
    assert.equal(typeof p1.body.nextCursor, "string");
    const p2 = await get(`?limit=10&cursor=${encodeURIComponent(p1.body.nextCursor)}`);
    assert.equal(p2.body.items.length, 10);
    assert.equal(p2.body.nextCursor, null);
  });
});

test("B5: status filter, single and multiple values", async () => {
  const statuses = ["open", "in_progress", "done"] as const;
  await withServer(seed(30, (i) => ({ status: statuses[i % 3] })), async (get) => {
    const done = await walk(get, "status=done", 100);
    assert.equal(done.length, 10);
    assert.ok(done.every((t) => t.status === "done"));
    const two = await walk(get, "status=open,in_progress", 7);
    assert.equal(two.length, 20);
    assert.ok(two.every((t) => t.status !== "done"));
    assert.deepEqual(two.map((t) => t.createdAt), [...two.map((t) => t.createdAt)].sort());
  });
});

test("B6: assignee filter, including 'none'", async () => {
  const who = ["ana", "bruno", null];
  await withServer(seed(30, (i) => ({ assignee: who[i % 3] })), async (get) => {
    const ana = await walk(get, "assignee=ana", 4);
    assert.equal(ana.length, 10);
    assert.ok(ana.every((t) => t.assignee === "ana"));
    const none = await walk(get, "assignee=none", 4);
    assert.equal(none.length, 10);
    assert.ok(none.every((t) => t.assignee === null));
    const nobody = await get("?assignee=zoe");
    assert.deepEqual(nobody.body, { items: [], nextCursor: null });
  });
});

test("B7: filters combine", async () => {
  const statuses = ["open", "done"] as const;
  await withServer(seed(40, (i) => ({ status: statuses[i % 2], assignee: i % 4 < 2 ? "ana" : "bruno" })), async (get) => {
    const r = await walk(get, "status=done&assignee=ana", 3);
    assert.equal(r.length, 10);
    assert.ok(r.every((t) => t.status === "done" && t.assignee === "ana"));
  });
});

test("B8: ties on createdAt are ordered by id and never duplicated or skipped across pages", async () => {
  const store = new TaskStore();
  for (let i = 0; i < 25; i++) store.add({ title: `tie ${i}`, createdAt: ts(Math.floor(i / 5)) });
  await withServer(store, async (get) => {
    const all = await walk(get, "", 3);
    assert.equal(all.length, 25);
    assert.deepEqual(all.map((t) => t.title), Array.from({ length: 25 }, (_, i) => `tie ${i}`));
    const ids = all.map((t) => t.id);
    assert.equal(new Set(ids).size, 25);
  });
});

test("B9: tasks created between page requests appear on later pages, nothing repeats", async () => {
  const store = seed(10);
  await withServer(store, async (get) => {
    const p1 = await get("?limit=4");
    store.add({ title: "late 1", createdAt: ts(100) });
    store.add({ title: "late 2", createdAt: ts(101) });
    const rest: T[] = [];
    let cursor = p1.body.nextCursor;
    while (cursor) {
      const p = await get(`?limit=4&cursor=${encodeURIComponent(cursor)}`);
      assert.equal(p.status, 200);
      rest.push(...p.body.items);
      cursor = p.body.nextCursor;
    }
    const titles = [...p1.body.items, ...rest].map((t: T) => t.title);
    assert.deepEqual(titles, [...Array.from({ length: 10 }, (_, i) => `task ${i}`), "late 1", "late 2"]);
  });
});

test("B10: limit bounds", async () => {
  await withServer(seed(150), async (get) => {
    assert.equal((await get("?limit=1")).body.items.length, 1);
    assert.equal((await get("?limit=100")).body.items.length, 100);
    for (const bad of ["0", "101", "-5", "abc", "2.5", ""]) {
      const r = await get(`?limit=${bad}`);
      assert.equal(r.status, 400, `limit=${bad} should be rejected`);
      assert.equal(r.body.error.code, "invalid_query");
      assert.equal(typeof r.body.error.message, "string");
    }
  });
});

test("B11: invalid status and malformed cursor are rejected", async () => {
  await withServer(seed(5), async (get) => {
    for (const q of ["?status=closed", "?status=open,nope", "?cursor=not-a-real-cursor", "?cursor=%%%"]) {
      const r = await get(q);
      assert.equal(r.status, 400, `${q} should be rejected`);
      assert.equal(r.body.error.code, "invalid_query");
    }
  });
});

test("B12: existing endpoints still work (regression)", async () => {
  const store = seed(2);
  await withServer(store, async (get) => {
    const server = (await get("")).body.items[0];
    assert.equal(server.title, "task 0");
    assert.ok("assignee" in server && "status" in server && "createdAt" in server && "id" in server);
  });
});
