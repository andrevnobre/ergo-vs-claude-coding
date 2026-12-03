Please implement the following feature. The project is in the current directory; run the tests with `npm test`.

---

**Issue #87: Filtering and pagination for `GET /tasks`**

`GET /tasks` currently returns every task in one response. Some teams have thousands of tasks, so we need filtering and pagination. Specification agreed with the frontend team:

**Query parameters** (all optional, can be combined):

| Parameter | Meaning |
|---|---|
| `status` | Comma-separated list of statuses, e.g. `status=open,in_progress`. Valid values: `open`, `in_progress`, `done`. |
| `assignee` | Only tasks assigned to this exact user. The special value `none` means tasks with no assignee. |
| `limit` | Page size: an integer from 1 to 100. Default: 20. |
| `cursor` | Opaque string returned by the previous page as `nextCursor`. The client sends the same filters with it. |

**Ordering:** by `createdAt` ascending; tasks with the same `createdAt` are ordered by `id` ascending.

**Response** (200):

```json
{ "items": [ /* tasks */ ], "nextCursor": "..." }
```

`nextCursor` is `null` when there are no more items after this page.

**Pagination must be stable:** walking through all pages must return every matching task exactly once, in order, even if new tasks are created between page requests (tasks created later simply appear on later pages), and even when several tasks share the same `createdAt`.

**Errors:** an invalid `status` value, a `limit` that is not an integer from 1 to 100, or a malformed `cursor` returns 400 with the same error shape the API already uses:

```json
{ "error": { "code": "invalid_query", "message": "<human-readable explanation>" } }
```

Please add tests for the new behaviour.
