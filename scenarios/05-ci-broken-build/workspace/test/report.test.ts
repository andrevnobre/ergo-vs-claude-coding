import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport } from "../src/index.ts";
import { totalsByRegion } from "../src/report.ts";
import { formatCents } from "../src/format.ts";

test("formats cents", () => {
  assert.equal(formatCents(1050), "€10.50");
  assert.equal(formatCents(5), "€0.05");
  assert.equal(formatCents(-250), "-€2.50");
});

test("totals by region", () => {
  assert.deepEqual(totalsByRegion([
    { region: "South", cents: 100 },
    { region: "North", cents: 300 },
    { region: "South", cents: 250 },
    { region: "East", cents: 350 },
  ]), [
    { region: "East", cents: 350 },
    { region: "South", cents: 350 },
    { region: "North", cents: 300 },
  ]);
});

test("builds the report", () => {
  assert.equal(
    buildReport([{ region: "North", cents: 1050 }, { region: "South", cents: 200 }]),
    "North  €10.50\nSouth  €2.00\nTOTAL  €12.50",
  );
});
