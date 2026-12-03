import { formatCents, padRight } from "./Format.ts";
import { totalsByRegion, type Sale } from "./report.ts";

/** Plain-text sales report, one line per region, plus a total line. */
export function buildReport(sales: Sale[]): string {
  const totals = totalsByRegion(sales);
  const width = Math.max(5, ...totals.map((t) => t.region.length)) + 2;
  const lines = totals.map((t) => `${padRight(t.region, width)}${formatCents(t.cents)}`);
  const grand = totals.reduce((s, t) => s + t.cents, 0);
  lines.push(`${padRight("TOTAL", width)}${formatCents(grand)}`);
  return lines.join("\n");
}
