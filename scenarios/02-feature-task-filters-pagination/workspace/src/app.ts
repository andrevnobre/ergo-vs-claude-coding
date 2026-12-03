import { createServer, type Server } from "node:http";
import { readJson, sendError, sendJson } from "./http.ts";
import { STATUSES, type Status, type TaskStore } from "./store.ts";

function byCreatedAt(a: { createdAt: string; id: string }, b: { createdAt: string; id: string }): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function createApp(store: TaskStore): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);

    try {
      if (req.method === "GET" && parts.length === 1 && parts[0] === "tasks") {
        const items = store.all().sort(byCreatedAt);
        return sendJson(res, 200, { items });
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
