import type { Db } from "./db.ts";
import { listOrdersForUser } from "./orders.ts";
import { listActiveUsers } from "./users.ts";

export interface RevenueLine { userId: string; orders: number; revenueCents: number; }

export async function revenueByUser(db: Db): Promise<RevenueLine[]> {
  const users = await listActiveUsers(db);
  const lines = await Promise.all(users.map(async (user) => {
    const orders = await listOrdersForUser(db, user.id);
    return { userId: user.id, orders: orders.length, revenueCents: orders.reduce((s, o) => s + o.totalCents, 0) };
  }));
  return lines.sort((a, b) => b.revenueCents - a.revenueCents || a.userId.localeCompare(b.userId, "en", { numeric: true }));
}
