#!/usr/bin/env bash
# Third-party judge (OpenAI Codex CLI) for the blind review pack.
# For each scenario and run, the judge sees the task and the two blind diffs (review/<scenario>/run-<n>-{A,B}.diff)
# as "Solution 1" and "Solution 2", twice: once with A first ("AB") and once with B first ("BA").
# It never sees the A/B key, model names, costs or hidden tests.
# Usage: runner/judge.sh [scenario] [run] [order]   (filters optional; skips outputs that already exist)
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODEL="${JUDGE_MODEL:-gpt-6-luna}"
EFFORT="${JUDGE_EFFORT:-high}"
OUTDIR="$ROOT/review/judge"
mkdir -p "$OUTDIR"

judge_one() { # <scenario> <run> <order: AB|BA>
  local s="$1" r="$2" order="$3" first second out tmp
  first="${order:0:1}"; second="${order:1:1}"
  out="$OUTDIR/$s/run-$r-$order.json"
  [ -s "$out" ] && return 0
  mkdir -p "$OUTDIR/$s"
  tmp="$(mktemp -d)"
  {
    cat "$ROOT/runner/judge/prompt.md"
    printf '\n## The task\n\n'; cat "$ROOT/scenarios/$s/prompt.md"
    printf '\n## Solution 1\n\n```diff\n'; cat "$ROOT/review/$s/run-$r-$first.diff"; printf '\n```\n'
    printf '\n## Solution 2\n\n```diff\n'; cat "$ROOT/review/$s/run-$r-$second.diff"; printf '\n```\n'
  } > "$tmp/input.md"
  codex exec --ephemeral --ignore-user-config --ignore-rules --skip-git-repo-check \
    -m "$MODEL" -c model_reasoning_effort="$EFFORT" -s read-only -C "$tmp" \
    --output-schema "$ROOT/runner/judge/schema.json" -o "$tmp/answer.json" - < "$tmp/input.md" > "$tmp/log.txt" 2>&1
  if node -e "JSON.parse(require('fs').readFileSync('$tmp/answer.json','utf8'))" 2>/dev/null; then
    node -e "
      const a=JSON.parse(require('fs').readFileSync('$tmp/answer.json','utf8'));
      const map={'1':'$first','2':'$second',tie:'tie'};
      const out={scenario:'$s',run:$r,order:'$order',judge:{tool:'codex exec',model:'$MODEL',effort:'$EFFORT'},
        scores:{'$first':a.solution1,'$second':a.solution2},preference:map[a.preference],reason:a.reason};
      require('fs').writeFileSync('$out',JSON.stringify(out,null,2)+'\n');"
    echo "ok   $s run-$r $order"
  else
    echo "FAIL $s run-$r $order: $(tail -3 "$tmp/log.txt" | tr '\n' ' ')"
  fi
  rm -rf "$tmp"
}

for dir in "$ROOT"/review/[0-9][0-9]-*/; do
  s="$(basename "$dir")"
  [ -n "${1:-}" ] && [ "$s" != "$1" ] && continue
  for r in 1 2 3; do
    [ -n "${2:-}" ] && [ "$r" != "$2" ] && continue
    for order in AB BA; do
      [ -n "${3:-}" ] && [ "$order" != "$3" ] && continue
      judge_one "$s" "$r" "$order"
    done
  done
done
