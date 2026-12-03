export interface Sale {
  region: string;
  cents: number;
}

export interface RegionTotal {
  region: string;
  cents: number;
}

/** Total per region, largest first (ties alphabetical). */
export function totalsByRegion(sales: Sale[]): RegionTotal[] {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    totals.set(sale.region, (totals.get(sale.region) ?? 0) + sale.cents);
  }
  console.log("totals", totals);
  return [...totals.entries()]
    .map(([region, cents]) => ({ region, cents }))
    .sort((a, b) => b.cents - a.cents || a.region.localeCompare(b.region));
}
