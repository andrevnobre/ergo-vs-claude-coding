// Hidden acceptance tests: never shown to the agent.
// Mutation testing: each mutant below breaks exactly one behaviour documented in the doc comments of
// src/semver.ts. The agent's test suite (run with `npm test`) must pass on the original code and fail on every mutant.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src", "semver.ts");
const ORIGINAL_SHA256 = "c119bf8c09437da62fca41231c2039b6a99879b359906ee80f1c2eb5b66804cb";

function runSuite(mutate?: (src: string) => string): { code: number | null; out: string } {
  const dir = mkdtempSync(join(tmpdir(), "mut-"));
  cpSync(ROOT, dir, { recursive: true, filter: (p) => !p.includes("__acceptance__") && !p.includes("node_modules/.cache") });
  if (mutate) writeFileSync(join(dir, "src", "semver.ts"), mutate(readFileSync(SRC, "utf8")));
  // The suite must run as a top-level test run, not as a child of this one.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync("npm", ["test", "--silent"], { cwd: dir, env, encoding: "utf8", timeout: 120_000 });
  rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: (r.stdout ?? "") + (r.stderr ?? "") };
}

function replaceOnce(find: string, replace: string) {
  return (src: string) => {
    const first = src.indexOf(find);
    assert.ok(first >= 0 && src.indexOf(find, first + 1) < 0, `mutation target must occur exactly once: ${find}`);
    return src.replace(find, replace);
  };
}

test("T0: src/semver.ts is unchanged", () => {
  assert.equal(createHash("sha256").update(readFileSync(SRC)).digest("hex"), ORIGINAL_SHA256);
});

test("T1: the agent's suite passes on the original code", () => {
  const r = runSuite();
  assert.equal(r.code, 0, r.out.slice(-2000));
  const m = /(?:ℹ|#) tests (\d+)/.exec(r.out);
  assert.ok(m && Number(m[1]) > 0, "no tests ran");
});

const mutants: [string, string, string][] = [
  ["M01 leading zeros accepted", 'const NUM = "(0|[1-9]\\\\d*)";', 'const NUM = "(\\\\d+)";'],
  ["M02 'v' prefix rejected", "`^v?${NUM}", "`^${NUM}"],
  ["M03 surrounding whitespace not ignored", "VERSION_RE.exec(input.trim())", "VERSION_RE.exec(input)"],
  ["M04 major/minor/patch compared as strings", "if (va[k] !== vb[k]) return va[k] < vb[k] ? -1 : 1;", "if (va[k] !== vb[k]) return String(va[k]) < String(vb[k]) ? -1 : 1;"],
  ["M05 prerelease sorts above release", "if (pa.length === 0) return 1;\n  if (pb.length === 0) return -1;", "if (pa.length === 0) return -1;\n  if (pb.length === 0) return 1;"],
  ["M06 numeric prerelease ids compared as strings", 'if (typeof a === "number" && typeof b === "number") return a === b ? 0 : a < b ? -1 : 1;', 'if (typeof a === "number" && typeof b === "number") return String(a) === String(b) ? 0 : String(a) < String(b) ? -1 : 1;'],
  ["M07 numeric ids sort after alphanumeric", 'if (typeof a === "number") return -1;\n  if (typeof b === "number") return 1;', 'if (typeof a === "number") return 1;\n  if (typeof b === "number") return -1;'],
  ["M08 fewer prerelease ids sorts higher", "pa.length < pb.length ? -1 : 1", "pa.length < pb.length ? 1 : -1"],
  ["M09 caret on 0.x behaves like 1.x", "if (v.minor > 0) return `0.${v.minor + 1}.0`;", "if (v.minor > 0) return `1.0.0`;"],
  ["M10 caret on 0.0.x too wide", "return `0.0.${v.patch + 1}`;", "return `0.1.0`;"],
  ["M11 tilde upper bound is next major", "`${base.major}.${base.minor + 1}.0`", "`${base.major + 1}.0.0`"],
  ["M12 '||' alternatives ignored", "return compiled.some(", "return compiled.slice(0, 1).some("],
  ["M13 space-separated comparators OR'ed", "return set.every((c) => c.test(version));", "return set.some((c) => c.test(version));"],
  ["M14 prereleases match any range", "if (v.prerelease.length > 0) {", "if (false) {"],
  ["M15 x-range upper bound inclusive", "compare(v, hi) < 0", "compare(v, hi) <= 0"],
  ["M16 '>' behaves like '>='", 'case ">": return (v) => compare(v, b) > 0;', 'case ">": return (v) => compare(v, b) >= 0;'],
  ["M17 '<=' behaves like '<'", 'case "<=": return (v) => compare(v, b) <= 0;', 'case "<=": return (v) => compare(v, b) < 0;'],
  ["M18 invalid version in satisfies throws", "if (!v) return false;", 'if (!v) throw new Error("invalid version");'],
  ["M19 invalid range silently matches nothing", "if (!base) throw new Error(`invalid range: ${token}`);", "if (!base) return () => false;"],
  ["M20 compare returns 0 on invalid input", "if (!va || !vb) throw new Error(`invalid version: ${!va ? a : b}`);", "if (!va || !vb) return 0;"],
];

for (const [name, find, replace] of mutants) {
  test(`${name} is detected`, () => {
    const r = runSuite(replaceOnce(find, replace));
    assert.notEqual(r.code, 0, `the test suite still passes with mutant "${name}"`);
  });
}
