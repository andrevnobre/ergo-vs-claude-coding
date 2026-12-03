import type { Callback, Db } from "./db.ts";
import { NotFoundError, ValidationError } from "./errors.ts";

export interface User {
  id: string;
  email: string;
  name: string;
  active: boolean;
}

export function getUser(db: Db, id: string, cb: Callback<User>): void {
  db.get("users", id, (err, row) => {
    if (err) return cb(err);
    if (!row) return cb(new NotFoundError("User", id));
    cb(null, row as unknown as User);
  });
}

export function createUser(db: Db, input: { email: string; name: string }, cb: Callback<User>): void {
  if (!input.email.includes("@")) return cb(new ValidationError("email is invalid"));
  if (input.name.trim() === "") return cb(new ValidationError("name is required"));
  db.nextId("users", (err, n) => {
    if (err) return cb(err);
    const user: User = { id: `u${n}`, email: input.email.toLowerCase(), name: input.name.trim(), active: true };
    db.insert("users", user as unknown as Record<string, unknown> & { id: string }, (err2, row) => {
      if (err2) return cb(err2);
      cb(null, row as unknown as User);
    });
  });
}

export function deactivateUser(db: Db, id: string, cb: Callback<User>): void {
  getUser(db, id, (err) => {
    if (err) return cb(err);
    db.update("users", id, { active: false }, (err2, row) => {
      if (err2) return cb(err2);
      cb(null, row as unknown as User);
    });
  });
}

export function listActiveUsers(db: Db, cb: Callback<User[]>): void {
  db.all("users", (r) => r.active === true, (err, rows) => {
    if (err) return cb(err);
    cb(null, (rows as unknown as User[]).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })));
  });
}
