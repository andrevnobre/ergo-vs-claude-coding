import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.ts";
import { TaskStore } from "../src/store.ts";

async function withServer(store: TaskStore, fn: (base: string) => Promise<void>) {
  const server = createApp(store);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("lists tasks ordered by creation time", async () => {
  const store = new TaskStore();
  store.add({ title: "b", createdAt: "2026-01-02T00:00:00.000Z" });
  store.add({ title: "a", createdAt: "2026-01-01T00:00:00.000Z" });
  store.add({ title: "c", createdAt: "2026-01-03T00:00:00.000Z" });
  await withServer(store, async (base) => {
    const res = await fetch(`${base}/tasks`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.items.map((t: { title: string }) => t.title), ["a", "b", "c"]);
  });
});

test("gets a task by id", async () => {
  const store = new TaskStore();
  const t = store.add({ title: "x" });
  await withServer(store, async (base) => {
    const res = await fetch(`${base}/tasks/${t.id}`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).title, "x");
    const missing = await fetch(`${base}/tasks/t_9999`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error.code, "not_found");
  });
});

test("creates a task", async () => {
  const store = new TaskStore();
  await withServer(store, async (base) => {
    const res = await fetch(`${base}/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "write docs", assignee: "ana" }),
    });
    assert.equal(res.status, 201);
    const task = await res.json();
    assert.equal(task.status, "open");
    assert.equal(task.assignee, "ana");
    assert.equal(store.all().length, 1);
  });
});

test("rejects invalid bodies", async () => {
  const store = new TaskStore();
  await withServer(store, async (base) => {
    const res = await fetch(`${base}/tasks`, { method: "POST", body: JSON.stringify({ status: "nope", title: "x" }) });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, "invalid_body");
  });
});
