#!/bin/bash
# pipeline/test.sh — Build source-dojo, serve it, run Cypress, report score.
#
# Usage (from repo root):
#   ./pipeline/test.sh
#
# Or from inside pipeline/:
#   ./test.sh
#
# Exits with code 0 only if Cypress passes at the expected score.
# The server is always killed on exit, even if tests fail.

set -e

# Resolve repo root regardless of where the script is called from
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

SOURCE_DIR="$ROOT/source-dojo"
TESTS_DIR="$ROOT/tests"
PORT=3000

# ---------------------------------------------------------------------------
# Cleanup — kill background server on exit
# ---------------------------------------------------------------------------
SERVER_PID=""
cleanup() {
  if [ -n "$SERVER_PID" ]; then
    echo ""
    echo "Stopping server (PID $SERVER_PID)..."
    kill "$SERVER_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
echo "=== Build ==="
echo "Building source-dojo..."
"$SOURCE_DIR/node_modules/util/buildscripts/build.sh" \
  --profile "$SOURCE_DIR/profiles/todomvc.profile.js" \
  --release
echo ""

# ---------------------------------------------------------------------------
# Serve
# ---------------------------------------------------------------------------
echo "=== Serve ==="
echo "Starting server on http://localhost:$PORT ..."
npx serve "$SOURCE_DIR" --listen "$PORT" > /dev/null 2>&1 &
SERVER_PID=$!

# Wait for server to be ready
for i in $(seq 1 10); do
  if curl -s "http://localhost:$PORT" > /dev/null 2>&1; then
    echo "Server ready."
    break
  fi
  if [ "$i" -eq 10 ]; then
    echo "Server did not start in time."
    exit 1
  fi
  sleep 1
done
echo ""

# ---------------------------------------------------------------------------
# Test
# ---------------------------------------------------------------------------
echo "=== Test ==="
npm --prefix "$TESTS_DIR" test
