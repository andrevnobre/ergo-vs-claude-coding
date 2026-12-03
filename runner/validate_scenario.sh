#!/usr/bin/env bash
# Checks that a scenario's hidden tests are fair before it is pre-registered:
#   - on the original workspace, the visible tests pass and the hidden tests FAIL (they measure the task);
#   - with the reference solution copied over the workspace, visible and hidden tests all PASS (the task is achievable).
# Runs in a Docker volume (case-sensitive Linux filesystem), exactly like the benchmark runs.
# Usage: runner/validate_scenario.sh <scenario-dir-name>
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDIR="$ROOT/scenarios/$1"
source "$ROOT/runner/lib.sh"

run() { # <host-dir> <label>
  local H="$1" label="$2" V="validate-$$-$2"
  (cd "$H" && git init -q -b main && git -c user.name=v -c user.email=v@l add -A && git -c user.name=v -c user.email=v@l commit -qm base)
  vol_create "$V"; vol_load "$V" "$H"
  local vis acc
  vis=$(docker run --rm --network none -v "$V:/work" "$IMAGE" bash -c 'npm test 2>&1' | grep -E '^ℹ (pass|fail) ' | tr '\n' ' ')
  vol_load "$V" "$SDIR/acceptance" __acceptance__
  acc=$(docker run --rm --network none -v "$V:/work" "$IMAGE" node --test --test-reporter=tap "__acceptance__/*.test.ts" 2>&1)
  echo "[$label] visible: $vis| hidden: $(grep -cE '^ok ' <<<"$acc") pass, $(grep -cE '^not ok ' <<<"$acc") fail"
  grep -E '^not ok ' <<<"$acc" | sed 's/^/    /'
  vol_rm "$V"
}

B="$(mktemp -d)"; cp -R "$SDIR/workspace/." "$B/"; run "$B" original
R="$(mktemp -d)"; cp -R "$SDIR/workspace/." "$R/"; cp -R "$SDIR/reference/." "$R/"; run "$R" reference
rm -rf "$B" "$R"
