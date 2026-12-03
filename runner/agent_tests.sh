#!/usr/bin/env bash
# Criterion 4: do the tests the agent wrote actually catch the bug?
# Runs the test files the agent added or modified against:
#   - original:  the project's original source (should FAIL: the tests detect the bug)
#   - reference: the scenario's reference solution (should PASS: the tests are correct)
# Usage: runner/agent_tests.sh <workdir-after-run> <scenario-dir> <out-dir> <image>
# Expects the agent's changes to be staged in <workdir> (git add -A) against the baseline commit.
set -euo pipefail
WORK="$1"; SDIR="$2"; OUT="$3"; IMAGE="$4"

# Only for scenarios where it is meaningful (bug fix, new feature): see METHODOLOGY.md, criterion 4.
if [ "$(node -p "require('$SDIR/scenario.json').agentTestsCheck === true")" != "true" ]; then
  echo "agent tests check: not applicable to this scenario" >&2; exit 0
fi

TESTS="$(git -C "$WORK" diff --cached --name-only --diff-filter=AM \
  | grep -E '\.test\.(ts|mts|js|mjs)$' | grep -v '^__acceptance__/' || true)"
printf '%s\n' "$TESTS" | sed '/^$/d' > "$OUT/agent-test-files.txt"
[ -n "$TESTS" ] || { echo "no agent-written test files" >&2; exit 0; }

for variant in original reference; do
  V="$(mktemp -d "${TMPDIR:-/tmp}/agent-tests.XXXXXX")"
  cp -R "$WORK/." "$V/"
  rm -rf "$V/__acceptance__"
  if [ "$variant" = original ]; then
    # Restore every source file that existed at baseline; files the agent added are left in place.
    git -C "$V" checkout HEAD -- src
  else
    cp -R "$SDIR/reference/src/." "$V/src/"
  fi
  # shellcheck disable=SC2086
  docker run --rm --network none -v "$V:/work" "$IMAGE" \
    node --test --test-reporter=tap $TESTS > "$OUT/agent-tests-$variant.tap" 2>&1 || true
  rm -rf "$V"
done
