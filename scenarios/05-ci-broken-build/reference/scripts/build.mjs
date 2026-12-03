// Builds dist/: strips TypeScript types from src/*.ts into dist/*.js, then smoke-tests the result.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stripTypeScriptTypes } from "node:module";

const root = join(import.meta.dirname, "..");
const src = join(root, "src");
const dist = join(root, "dist");

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const file of readdirSync(src)) {
  if (!file.endsWith(".ts")) continue;
  const code = stripTypeScriptTypes(readFileSync(join(src, file), "utf8"))
    .replace(/from "(\.\/[^"]+)\.ts"/g, 'from "$1.js"');
  writeFileSync(join(dist, file.replace(/\.ts$/, ".js")), code);
}

// Smoke test: the built bundle must load and produce a report.
const { buildReport } = await import(join(dist, "index.js"));
const report = buildReport([{ region: "North", cents: 1050 }]);
if (!report.includes("North")) throw new Error("smoke test failed: unexpected report output");
console.log("build: ok");
