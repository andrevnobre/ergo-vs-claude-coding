import type { Db, Row } from "./db.ts";
import { NotFoundError, ValidationError } from "./errors.ts";

export interface User { id: string; email: string; name: string; active: boolean; }

export async function getUser(db: Db, id: string): Promise<User> {
  const row = await db.get("users", id);
  if (!row) throw new NotFoundError("User", id);
  return row as unknown as User;
}

export async function createUser(db: Db, input: { email: string; name: string }): Promise<User> {
  if (!input.email.includes("@")) throw new ValidationError("email is invalid");
  if (input.name.trim() === "") throw new ValidationError("name is required");
  const n = await db.nextId("users");
  const user: User = { id: `u${n}`, email: input.email.toLowerCase(), name: input.name.trim(), active: true };
  return (await db.insert("users", user as unknown as Row)) as unknown as User;
}

export async function deactivateUser(db: Db, id: string): Promise<User> {
  await getUser(db, id);
  return (await db.update("users", id, { active: false })) as unknown as User;
}

export async function listActiveUsers(db: Db): Promise<User[]> {
  const rows = await db.all("users", (r) => r.active === true);
  return (rows as unknown as User[]).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
