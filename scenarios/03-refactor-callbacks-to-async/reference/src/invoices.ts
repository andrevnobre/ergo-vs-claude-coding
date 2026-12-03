import type { Db, Row } from "./db.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import type { Order } from "./orders.ts";
import { getUser } from "./users.ts";

export interface Invoice { id: string; number: string; orderId: string; email: string; totalCents: number; }

export async function createInvoice(db: Db, orderId: string): Promise<Invoice> {
  const row = await db.get("orders", orderId);
  if (!row) throw new NotFoundError("Order", orderId);
  const order = row as unknown as Order;
  const existing = await db.all("invoices", (r) => r.orderId === orderId);
  if (existing.length > 0) throw new ValidationError(`order ${orderId} is already invoiced`);
  const user = await getUser(db, order.userId);
  const n = await db.nextId("invoices");
  const invoice: Invoice = { id: `i${n}`, number: `INV-${String(n).padStart(6, "0")}`, orderId, email: user.email, totalCents: order.totalCents };
  return (await db.insert("invoices", invoice as unknown as Row)) as unknown as Invoice;
}
