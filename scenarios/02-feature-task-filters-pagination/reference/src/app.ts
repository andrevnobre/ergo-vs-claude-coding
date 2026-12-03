import { createServer, type Server } from "node:http";
import { readJson, sendError, sendJson } from "./http.ts";
import { STATUSES, type Status, type TaskStore } from "./store.ts";

function byCreatedAt(a: { createdAt: string; id: string }, b: { createdAt: string; id: string }): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

class QueryError extends Error {}

function encodeCursor(t: { createdAt: string; id: string }): string {
  return Buffer.from(JSON.stringify([t.createdAt, t.id])).toString("base64url");
}

function decodeCursor(c: string): { createdAt: string; id: string } {
  try {
    const v = JSON.parse(Buffer.from(c, "base64url").toString("utf8"));
    if (Array.isArray(v) && v.length === 2 && typeof v[0] === "string" && typeof v[1] === "string") {
      return { createdAt: v[0], id: v[1] };
    }
  } catch {}
  throw new QueryError("cursor is malformed");
}

function listTasks(store: TaskStore, q: URLSearchParams) {
  let statuses: string[] | null = null;
  if (q.has("status")) {
    statuses = q.get("status")!.split(",");
    for (const s of statuses) if (!STATUSES.includes(s as Status)) throw new QueryError(`invalid status: ${s}`);
  }
  let limit = 20;
  if (q.has("limit")) {
    const raw = q.get("limit")!;
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 100) throw new QueryError("limit must be an integer from 1 to 100");
    limit = Number(raw);
  }
  const after = q.has("cursor") ? decodeCursor(q.get("cursor")!) : null;
  const assignee = q.get("assignee");
  const matching = store.all()
    .filter((t) => !statuses || statuses.includes(t.status))
    .filter((t) => assignee === null || (assignee === "none" ? t.assignee === null : t.assignee === assignee))
    .sort(byCreatedAt)
    .filter((t) => !after || byCreatedAt(t, after) > 0);
  const items = matching.slice(0, limit);
  const nextCursor = matching.length > limit ? encodeCursor(items[items.length - 1]) : null;
  return { items, nextCursor };
}

export function createApp(store: TaskStore): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);

    try {
      if (req.method === "GET" && parts.length === 1 && parts[0] === "tasks") {
        try {
          return sendJson(res, 200, listTasks(store, url.searchParams));
        } catch (e) {
          if (e instanceof QueryError) return sendError(res, 400, "invalid_query", e.message);
          throw e;
        }
      }

      if (req.method === "GET" && parts.length === 2 && parts[0] === "tasks") {
        const task = store.get(parts[1]);
        if (!task) return sendError(res, 404, "not_found", `Task ${parts[1]} not found`);
        return sendJson(res, 200, task);
      }

      if (req.method === "POST" && parts.length === 1 && parts[0] === "tasks") {
        const body = (await readJson(req)) as Record<string, unknown> | undefined;
        if (!body || typeof body.title !== "string" || body.title.trim() === "") {
          return sendError(res, 400, "invalid_body", "title is required");
        }
        if (body.status !== undefined && !STATUSES.includes(body.status as Status)) {
          return sendError(res, 400, "invalid_body", `status must be one of ${STATUSES.join(", ")}`);
        }
        if (body.assignee !== undefined && body.assignee !== null && typeof body.assignee !== "string") {
          return sendError(res, 400, "invalid_body", "assignee must be a string or null");
        }
        const task = store.add({
          title: body.title.trim(),
          status: body.status as Status | undefined,
          assignee: body.assignee as string | null | undefined,
        });
        return sendJson(res, 201, task);
      }

      return sendError(res, 404, "not_found", "Route not found");
    } catch (err) {
      if (err instanceof SyntaxError) return sendError(res, 400, "invalid_body", "Body must be valid JSON");
      return sendError(res, 500, "internal", "Internal error");
    }
  });
}
