#!/usr/bin/env bash
# Continuous integration: the same steps run on every pull request (Linux runners).
set -euo pipefail
cd "$(dirname "$0")"

echo "== lint"
node scripts/lint.mjs

echo "== test"
npm test

echo "== build"
node scripts/build.mjs

echo "CI passed"
