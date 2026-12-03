#!/usr/bin/env bash
# Runs one scenario with one model, once, and records everything under results/.
# Usage: runner/run.sh <scenario-dir-name> <model: ergo|opus> <run-number>
set -euo pipefail

SCENARIO="$1"; MODEL="$2"; RUN="$3"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDIR="$ROOT/scenarios/$SCENARIO"
OUT="$ROOT/${RESULTS_DIR:-results}/$SCENARIO/$MODEL/run-$RUN" # RESULTS_DIR=results/_pilot for pilot runs
IMAGE="ergo-vs-claude-runner"
source "$(dirname "$0")/lib.sh"
LITELLM_IMAGE="ghcr.io/berriai/litellm@sha256:2a7674629d3fe9307c7906a2d72488de6a875e27228fbe0332756753ec4d24b2" # litellm 1.112.1
NETWORK="bench-net"
REGION="${AWS_REGION:-eu-west-1}"
MAX_TURNS="${MAX_TURNS:-80}"
WALL_CLOCK_LIMIT="${WALL_CLOCK_LIMIT:-1800}" # seconds

MODEL_ID="$(node -p "require('$ROOT/runner/models.json')['$MODEL'].bedrockId")"
VIA="$(node -p "require('$ROOT/runner/models.json')['$MODEL'].via")"
[ -d "$SDIR/workspace" ] || { echo "unknown scenario: $SCENARIO" >&2; exit 1; }
[ -e "$OUT" ] && { echo "already exists: $OUT (results are never overwritten)" >&2; exit 1; }
mkdir -p "$OUT"

# 1. Fresh copy of the workspace, with a baseline commit to diff against.
#    The agent only ever sees this directory: no prompt files, no acceptance tests, no other results.
WORK="$(mktemp -d "${TMPDIR:-/tmp}/bench.XXXXXX")"
cp -R "$SDIR/workspace/." "$WORK/"
git -C "$WORK" init -q -b main
git -C "$WORK" -c user.name=bench -c user.email=bench@localhost add -A
git -C "$WORK" -c user.name=bench -c user.email=bench@localhost commit -q -m baseline
VOL="bench-work-$$"
vol_create "$VOL"
vol_load "$VOL" "$WORK"

# 2. Short-lived AWS credentials for the containers (never written to disk).
eval "$(aws configure export-credentials --format env)"
docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null

# Model-specific connection. Everything else about the agent run is identical.
if [ "$VIA" = "litellm" ]; then
  # Ergo: Claude Code -> LiteLLM proxy -> Bedrock OpenAI-compatible API (AWS's documented setup).
  # A fresh proxy with a fresh short-term Bedrock key for every run, so no state is shared between runs.
  export AWS_BEARER_TOKEN_BEDROCK="$(docker run --rm -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_SESSION_TOKEN \
    -v "$ROOT/runner:/r:ro" --entrypoint python "$LITELLM_IMAGE" /r/bedrock_token.py "$REGION")"
  docker rm -f bench-litellm >/dev/null 2>&1 || true
  docker run -d --name bench-litellm --network "$NETWORK" -e AWS_BEARER_TOKEN_BEDROCK \
    -v "$ROOT/runner/litellm.yaml:/config.yaml:ro" "$LITELLM_IMAGE" --config /config.yaml --port 4000 >/dev/null
  for _ in $(seq 1 60); do
    docker run --rm --network "$NETWORK" "$IMAGE" node -e \
      "fetch('http://bench-litellm:4000/health/liveliness').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" && break
    sleep 2
  done
  CONN_ENV=(-e ANTHROPIC_BASE_URL=http://bench-litellm:4000 -e ANTHROPIC_API_KEY=sk-ergo-local
            -e CLAUDE_CODE_MAX_CONTEXT_TOKENS=1048568)
else
  # Claude: Claude Code -> Bedrock (native integration).
  CONN_ENV=(-e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_SESSION_TOKEN -e AWS_REGION="$REGION"
            -e CLAUDE_CODE_USE_BEDROCK=1)
fi

CONTAINER="bench-$SCENARIO-$MODEL-$RUN-$$"
( exec 2>/dev/null; sleep "$WALL_CLOCK_LIMIT"; docker kill "$CONTAINER" >/dev/null 2>&1 && echo "killed: wall-clock limit" >> "$OUT/stderr.log" ) &
WATCHDOG=$!
disown "$WATCHDOG" 2>/dev/null || true

START_MS=$(node -p 'Date.now()')
set +e
# Same harness, same flags, same prompt for every model; only the model ID changes.
# --bare: no user CLAUDE.md, memory, hooks, plugins or MCP servers from the host.
# Every model alias (incl. the small/fast one used for background tasks) points to the model under test.
docker run --rm --name "$CONTAINER" --network "$NETWORK" \
  -v "$VOL:/work" \
  "${CONN_ENV[@]}" \
  -e CLAUDE_CODE_SUBAGENT_MODEL="$MODEL_ID" \
  -e CLAUDE_CODE_MAX_OUTPUT_TOKENS=32000 \
  -e ANTHROPIC_MODEL="$MODEL_ID" \
  -e ANTHROPIC_DEFAULT_OPUS_MODEL="$MODEL_ID" \
  -e ANTHROPIC_DEFAULT_SONNET_MODEL="$MODEL_ID" \
  -e ANTHROPIC_DEFAULT_HAIKU_MODEL="$MODEL_ID" \
  -e ANTHROPIC_SMALL_FAST_MODEL="$MODEL_ID" \
  -e DISABLE_TELEMETRY=1 -e DISABLE_ERROR_REPORTING=1 \
  "$IMAGE" \
  claude -p "$(cat "$SDIR/prompt.md")" \
    --bare \
    --model "$MODEL_ID" \
    --output-format stream-json --verbose \
    --effort medium \
    --permission-mode bypassPermissions \
    --max-turns "$MAX_TURNS" \
    --no-session-persistence \
  > "$OUT/transcript.jsonl" 2>> "$OUT/stderr.log"
AGENT_EXIT=$?
set -e
END_MS=$(node -p 'Date.now()')
pkill -P "$WATCHDOG" 2>/dev/null || true; kill "$WATCHDOG" 2>/dev/null || true
if [ "$VIA" = "litellm" ]; then
  docker logs bench-litellm > "$OUT/proxy.log" 2>&1 || true
  docker rm -f bench-litellm >/dev/null 2>&1 || true
fi

# 3. What the agent changed (computed on the host from an export of the volume).
rm -rf "$WORK" && mkdir -p "$WORK"
vol_export "$VOL" "$WORK"
git -C "$WORK" add -A
git -C "$WORK" diff --cached --stat > "$OUT/diffstat.txt"
git -C "$WORK" diff --cached --numstat > "$OUT/numstat.txt"
git -C "$WORK" diff --cached > "$OUT/diff.patch"

# 4. Evaluation, offline: the project's own test command, then the hidden acceptance tests.
#    Both run inside the volume, on the agent's final files.
set +e
docker run --rm --network none -v "$VOL:/work" "$IMAGE" \
  bash -c 'npm test' > "$OUT/visible-tests.txt" 2>&1
VISIBLE_EXIT=$?
vol_load "$VOL" "$SDIR/acceptance" __acceptance__
docker run --rm --network none -v "$VOL:/work" "$IMAGE" \
  node --test --test-reporter=tap "__acceptance__/*.test.ts" > "$OUT/acceptance.tap" 2>&1
ACCEPT_EXIT=$?
set -e

# 5. Criterion 4: do the agent's own tests fail on the original code and pass on the reference solution?
"$ROOT/runner/agent_tests.sh" "$WORK" "$SDIR" "$OUT" "$IMAGE" || true

node "$ROOT/runner/metrics.mjs" \
  --out "$OUT" --model "$MODEL" --model-id "$MODEL_ID" --scenario "$SCENARIO" --run "$RUN" \
  --agent-exit "$AGENT_EXIT" --visible-exit "$VISIBLE_EXIT" --acceptance-exit "$ACCEPT_EXIT" \
  --wall-ms "$((END_MS - START_MS))"

rm -rf "$WORK"
vol_rm "$VOL"
echo "done: $OUT"
