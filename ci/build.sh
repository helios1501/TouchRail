#!/usr/bin/env bash
set -euo pipefail
export TOOLS="$(mktemp -d)"
trap 'rm -rf "$TOOLS"' EXIT
ln -s "${NSIS_USR:-/usr}" "$TOOLS/usr"
mkdir -p ../shared
cp ci/runtime/package*.json "$TOOLS/"
npm ci --prefix "$TOOLS" --ignore-scripts --force --no-audit --no-fund
bash package.sh
npm test
BUNDLE="$TOOLS/release/rail.cjs" node check.js
python3 verify.py "$TOOLS/release"
