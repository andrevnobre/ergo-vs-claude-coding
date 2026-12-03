// Turns the raw artifacts of one run into metrics.json.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const { values: a } = parseArgs({
  options: Object.fromEntries(
    ["out", "model", "model-id", "scenario", "run", "agent-exit", "visible-exit", "acceptance-exit", "wall-ms"]
      .map((k) => [k, { type: "string" }]),
  ),
});

const here = dirname(fileURLToPath(import.meta.url));
const prices = JSON.parse(readFileSync(join(here, "prices.json"), "utf8"))[a.model];
const read = (f) => (existsSync(join(a.out, f)) ? readFileSync(join(a.out, f), "utf8") : "");

// --- transcript ---
const events = read("transcript.jsonl").split("\n").filter(Boolean).flatMap((l) => {
  try { return [JSON.parse(l)]; } catch { return []; }
});
const result = events.findLast((e) => e.type === "result") ?? null;
const toolCalls = {};
let assistantMessages = 0;
for (const e of events) {
  if (e.type !== "assistant") continue;
  assistantMessages++;
  for (const block of e.message?.content ?? []) {
    if (block.type === "tool_use") toolCalls[block.name] = (toolCalls[block.name] ?? 0) + 1;
  }
}

// Token usage summed over every model call in the session (modelUsage is per model; all aliases point to the model under test).
const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
for (const u of Object.values(result?.modelUsage ?? {})) {
  usage.input += u.inputTokens ?? 0;
  usage.output += u.outputTokens ?? 0;
  usage.cacheRead += u.cacheReadInputTokens ?? 0;
  usage.cacheWrite += u.cacheCreationInputTokens ?? 0;
}
if (!result?.modelUsage && result?.usage) {
  usage.input = result.usage.input_tokens ?? 0;
  usage.output = result.usage.output_tokens ?? 0;
  usage.cacheRead = result.usage.cache_read_input_tokens ?? 0;
  usage.cacheWrite = result.usage.cache_creation_input_tokens ?? 0;
}
// Cost per component, USD. Cached input is billed at its own rates, so it is kept apart from fresh input.
const round = (n) => Number(n.toFixed(4));
const costBreakdown = {
  input: round((usage.input * prices.input) / 1e6),
  cacheWrite: round((usage.cacheWrite * prices.cacheWrite) / 1e6),
  cacheRead: round((usage.cacheRead * prices.cacheRead) / 1e6),
  output: round((usage.output * prices.output) / 1e6),
};
const costUsd = costBreakdown.input + costBreakdown.cacheWrite + costBreakdown.cacheRead + costBreakdown.output;
const costIn = round(costBreakdown.input + costBreakdown.cacheWrite + costBreakdown.cacheRead);

// --- tests ---
function tap(text) {
  const tests = [...text.matchAll(/^(not ok|ok) \d+ - (.+?)(?: #.*)?$/gm)]
    .filter((m) => !m[0].startsWith(" "))
    .map((m) => ({ name: m[2].trim(), passed: m[1] === "ok" }));
  return { passed: tests.filter((t) => t.passed).length, total: tests.length, tests };
}
const acceptance = tap(read("acceptance.tap"));

// Criterion 4: agent-written tests should fail on the original code and pass on the reference solution.
const scenarioConfig = JSON.parse(readFileSync(join(here, "..", "scenarios", a.scenario, "scenario.json"), "utf8"));
const agentTestFiles = read("agent-test-files.txt").split("\n").filter(Boolean);
const onOriginal = tap(read("agent-tests-original.tap"));
const onReference = tap(read("agent-tests-reference.tap"));
const agentTests = !scenarioConfig.agentTestsCheck ? { applicable: false } : {
  applicable: true,
  files: agentTestFiles,
  onOriginal: { passed: onOriginal.passed, total: onOriginal.total },
  onReference: { passed: onReference.passed, total: onReference.total },
  // Null when the check did not run (no test files, or a run made before this check existed).
  detectsBug: agentTestFiles.length === 0 ? false
    : existsSync(join(a.out, "agent-tests-original.tap")) ? onOriginal.total > 0 && onOriginal.passed < onOriginal.total : null,
  passOnReference: existsSync(join(a.out, "agent-tests-reference.tap"))
    ? onReference.total > 0 && onReference.passed === onReference.total : null,
};
const visibleText = read("visible-tests.txt");
const num = (re) => Number(visibleText.match(re)?.[1] ?? NaN);

// --- diff ---
const files = read("numstat.txt").split("\n").filter(Boolean).map((l) => {
  const [added, removed, path] = l.split("\t");
  return { path, added: Number(added), removed: Number(removed) };
});

const metrics = {
  scenario: a.scenario,
  model: a.model,
  modelId: a["model-id"],
  run: Number(a.run),
  timestamp: new Date().toISOString(),
  agent: {
    exitCode: Number(a["agent-exit"]),
    resultSubtype: result?.subtype ?? null,
    isError: result?.is_error ?? null,
    numTurns: result?.num_turns ?? null,
    assistantMessages,
    toolCalls,
    durationMs: result?.duration_ms ?? null,
    wallClockMs: Number(a["wall-ms"]),
    finalMessage: result?.result ?? null,
  },
  tokens: usage,
  costUsd: round(costUsd),
  cost: {
    in: costIn,
    out: costBreakdown.output,
    total: round(costUsd),
    breakdown: costBreakdown,
    pricesPerMTok: prices,
  },
  claudeCodeReportedCostUsd: result?.total_cost_usd ?? null,
  visibleTests: {
    exitCode: Number(a["visible-exit"]),
    pass: num(/^ℹ pass (\d+)/m),
    fail: num(/^ℹ fail (\d+)/m),
  },
  acceptance: { ...acceptance, exitCode: Number(a["acceptance-exit"]) },
  agentTests,
  success: Number(a["acceptance-exit"]) === 0 && acceptance.total > 0 && acceptance.passed === acceptance.total,
  diff: {
    files,
    filesChanged: files.length,
    linesAdded: files.reduce((s, f) => s + (f.added || 0), 0),
    linesRemoved: files.reduce((s, f) => s + (f.removed || 0), 0),
  },
};

writeFileSync(join(a.out, "metrics.json"), JSON.stringify(metrics, null, 2) + "\n");
console.log(
  `${a.scenario} ${a.model} run-${a.run}: acceptance ${acceptance.passed}/${acceptance.total}, ` +
  `turns ${metrics.agent.numTurns}, $${metrics.costUsd}, ${(metrics.agent.wallClockMs / 1000).toFixed(0)}s`,
);
