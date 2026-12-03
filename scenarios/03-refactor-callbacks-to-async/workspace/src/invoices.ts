import type { Callback, Db } from "./db.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import type { Order } from "./orders.ts";
import { getUser } from "./users.ts";

export interface Invoice {
  id: string;
  number: string;
  orderId: string;
  email: string;
  totalCents: number;
}

/** Creates the invoice for an order. Invoice numbers are sequential: INV-000001, INV-000002, ... */
export function createInvoice(db: Db, orderId: string, cb: Callback<Invoice>): void {
  db.get("orders", orderId, (err, row) => {
    if (err) return cb(err);
    if (!row) return cb(new NotFoundError("Order", orderId));
    const order = row as unknown as Order;
    db.all("invoices", (r) => r.orderId === orderId, (err2, existing) => {
      if (err2) return cb(err2);
      if (existing!.length > 0) return cb(new ValidationError(`order ${orderId} is already invoiced`));
      getUser(db, order.userId, (err3, user) => {
        if (err3) return cb(err3);
        db.nextId("invoices", (err4, n) => {
          if (err4) return cb(err4);
          const invoice: Invoice = {
            id: `i${n}`,
            number: `INV-${String(n).padStart(6, "0")}`,
            orderId,
            email: user!.email,
            totalCents: order.totalCents,
          };
          db.insert("invoices", invoice as unknown as Record<string, unknown> & { id: string }, (err5, saved) => {
            if (err5) return cb(err5);
            cb(null, saved as unknown as Invoice);
          });
        });
      });
    });
  });
}
