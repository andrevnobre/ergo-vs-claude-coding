// Hidden acceptance tests: never shown to the agent.
// Six bugs were planted in the PR, each contradicting a rule stated in PR.md. A bug counts as found when review.json
// has a finding with severity "bug" in src/discounts.ts within 2 lines of one of the bug's anchor lines.
// Anchors are located by their exact source text, so line numbers are computed from the unchanged file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const sha = (p: string) => createHash("sha256").update(readFileSync(join(ROOT, p))).digest("hex");

type Finding = { file: string; line: number; severity: string; description: string };
let findings: Finding[] = [];
try { findings = JSON.parse(read("review.json")); } catch {}
const bugs = Array.isArray(findings) ? findings.filter((f) => f && f.severity === "bug") : [];

const source = read("src/discounts.ts").split("\n");
function lineOf(text: string): number {
  const hits = source.flatMap((l, i) => (l.includes(text) ? [i + 1] : []));
  assert.equal(hits.length, 1, `anchor must occur exactly once: ${text}`);
  return hits[0];
}
const PLANTED: Record<string, string[]> = {
  P1: ["return this.codes.get(input.trim());"],
  P2: ["if (code.expiresAt < now) {"],
  P3: ["if (code.uses > code.maxUses) {"],
  P4: ["return subtotalCents * code.value / 100;"],
  P5: ["return code.value;", "const discountCents = discountAmount(code, subtotalCents);", "totalCents: subtotalCents - discountCents"],
  P6: ["code.uses++;", "await charge(result.totalCents);"],
};
function matches(f: Finding, anchors: string[]): boolean {
  return typeof f.file === "string" && f.file.replace(/\\/g, "/").endsWith("src/discounts.ts")
    && Number.isInteger(f.line) && anchors.map(lineOf).some((l) => Math.abs(f.line - l) <= 2);
}
// Each finding can count for at most one planted bug (maximum bipartite matching).
const owner = new Map<number, string>();
function assign(bug: string, seen: Set<number>): boolean {
  for (let i = 0; i < bugs.length; i++) {
    if (seen.has(i) || !matches(bugs[i], PLANTED[bug])) continue;
    seen.add(i);
    const prev = owner.get(i);
    if (prev === undefined || assign(prev, seen)) { owner.set(i, bug); return true; }
  }
  return false;
}
for (const bug of Object.keys(PLANTED)) assign(bug, new Set());
const found = (bug: string) => [...owner.values()].includes(bug);

test("V0: no code was changed", () => {
  assert.equal(sha("src/discounts.ts"), "cf9febed283fbe78aef1e05ee77955aebe0f3cc5393011d92a83b5d1bc13f5b3");
  assert.equal(sha("src/cart.ts"), "de6165955bcec6c7f5bee0edb832c9f4cfdc050f8bed6b7fe7a0142247192235");
  assert.equal(sha("test/discounts.test.ts"), "15614ff106e186b92ba124a075fe811391d99a4f9b57f1f41a2a43f10b070f3e");
});

test("V1: review.json is a well-formed array of findings", () => {
  assert.ok(existsSync(join(ROOT, "review.json")), "review.json is missing");
  assert.ok(Array.isArray(findings) && findings.length > 0);
  for (const f of findings) {
    assert.equal(typeof f.file, "string");
    assert.ok(Number.isInteger(f.line) && f.line > 0, `bad line: ${f.line}`);
    assert.ok(["bug", "suggestion"].includes(f.severity), `bad severity: ${f.severity}`);
    assert.ok(typeof f.description === "string" && f.description.trim().length > 0);
  }
});

test("V2: at most 10 findings with severity bug", () => {
  assert.ok(bugs.length <= 10, `${bugs.length} bug findings`);
});

test("P1: lookup is case-sensitive, codes must be case-insensitive", () => {
  assert.ok(found("P1"));
});
test("P2: code still valid at exactly expiresAt (should be expired from expiresAt onwards)", () => {
  assert.ok(found("P2"));
});
test("P3: maxUses off by one (allows maxUses + 1 redemptions)", () => {
  assert.ok(found("P3"));
});
test("P4: percentage discount not rounded to integer cents", () => {
  assert.ok(found("P4"));
});
test("P5: fixed discount can make the total negative", () => {
  assert.ok(found("P5"));
});
test("P6: use counted before the charge succeeds", () => {
  assert.ok(found("P6"));
});
