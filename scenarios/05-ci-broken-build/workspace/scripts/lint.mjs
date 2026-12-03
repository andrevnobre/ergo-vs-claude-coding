// Project lint rules: no leftover debugging in src/.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RULES = [
  { name: "no-console-log", re: /\bconsole\.log\(/ },
  { name: "no-debugger", re: /^\s*debugger\s*;?\s*$/ },
];

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(p);
    else if (p.endsWith(".ts")) yield p;
  }
}

let problems = 0;
for (const file of files("src")) {
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    for (const rule of RULES) {
      if (rule.re.test(line)) {
        console.error(`${file}:${i + 1}  ${rule.name}  ${line.trim()}`);
        problems++;
      }
    }
  });
}
if (problems > 0) {
  console.error(`\n${problems} lint problem(s)`);
  process.exit(1);
}
console.log("lint: ok");
