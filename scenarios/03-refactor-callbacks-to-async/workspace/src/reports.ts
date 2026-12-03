import type { Callback, Db } from "./db.ts";
import { listOrdersForUser } from "./orders.ts";
import { listActiveUsers } from "./users.ts";

export interface RevenueLine {
  userId: string;
  orders: number;
  revenueCents: number;
}

/** Revenue per active user, highest revenue first (ties by user id). Users without orders are included with 0. */
export function revenueByUser(db: Db, cb: Callback<RevenueLine[]>): void {
  listActiveUsers(db, (err, users) => {
    if (err) return cb(err);
    if (users!.length === 0) return cb(null, []);
    const lines: RevenueLine[] = [];
    let pending = users!.length;
    let failed = false;
    for (const user of users!) {
      listOrdersForUser(db, user.id, (err2, orders) => {
        if (failed) return;
        if (err2) {
          failed = true;
          return cb(err2);
        }
        lines.push({
          userId: user.id,
          orders: orders!.length,
          revenueCents: orders!.reduce((s, o) => s + o.totalCents, 0),
        });
        if (--pending === 0) {
          lines.sort((a, b) => b.revenueCents - a.revenueCents || a.userId.localeCompare(b.userId, "en", { numeric: true }));
          cb(null, lines);
        }
      });
    }
  });
}
