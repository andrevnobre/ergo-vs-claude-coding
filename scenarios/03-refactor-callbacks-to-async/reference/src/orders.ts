import type { Db, Row } from "./db.ts";
import { ValidationError } from "./errors.ts";
import { getUser } from "./users.ts";

export interface OrderItem { sku: string; qty: number; priceCents: number; }
export interface Order { id: string; userId: string; items: OrderItem[]; totalCents: number; }

export function orderTotal(items: OrderItem[]): number {
  return items.reduce((sum, i) => sum + i.qty * i.priceCents, 0);
}

export async function createOrder(db: Db, input: { userId: string; items: OrderItem[] }): Promise<Order> {
  if (input.items.length === 0) throw new ValidationError("an order needs at least one item");
  for (const item of input.items) {
    if (!Number.isInteger(item.qty) || item.qty < 1) throw new ValidationError(`invalid quantity for ${item.sku}`);
  }
  const user = await getUser(db, input.userId);
  if (!user.active) throw new ValidationError("user is not active");
  const n = await db.nextId("orders");
  const order: Order = { id: `o${n}`, userId: input.userId, items: input.items, totalCents: orderTotal(input.items) };
  return (await db.insert("orders", order as unknown as Row)) as unknown as Order;
}

export async function listOrdersForUser(db: Db, userId: string): Promise<Order[]> {
  await getUser(db, userId);
  const rows = await db.all("orders", (r) => r.userId === userId);
  return (rows as unknown as Order[]).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
