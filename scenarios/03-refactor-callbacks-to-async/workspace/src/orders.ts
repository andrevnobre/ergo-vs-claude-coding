import type { Callback, Db } from "./db.ts";
import { ValidationError } from "./errors.ts";
import { getUser } from "./users.ts";

export interface OrderItem {
  sku: string;
  qty: number;
  priceCents: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  totalCents: number;
}

export function orderTotal(items: OrderItem[]): number {
  return items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);
}

export function createOrder(db: Db, input: { userId: string; items: OrderItem[] }, cb: Callback<Order>): void {
  if (input.items.length === 0) return cb(new ValidationError("an order needs at least one item"));
  for (const item of input.items) {
    if (!Number.isInteger(item.qty) || item.qty < 1) return cb(new ValidationError(`invalid quantity for ${item.sku}`));
  }
  getUser(db, input.userId, (err, user) => {
    if (err) return cb(err);
    if (!user!.active) return cb(new ValidationError("user is not active"));
    db.nextId("orders", (err2, n) => {
      if (err2) return cb(err2);
      const order: Order = { id: `o${n}`, userId: input.userId, items: input.items, totalCents: orderTotal(input.items) };
      db.insert("orders", order as unknown as Record<string, unknown> & { id: string }, (err3, row) => {
        if (err3) return cb(err3);
        cb(null, row as unknown as Order);
      });
    });
  });
}

export function listOrdersForUser(db: Db, userId: string, cb: Callback<Order[]>): void {
  getUser(db, userId, (err) => {
    if (err) return cb(err);
    db.all("orders", (r) => r.userId === userId, (err2, rows) => {
      if (err2) return cb(err2);
      cb(null, (rows as unknown as Order[]).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })));
    });
  });
}
