#!/usr/bin/env bash
# Run the Parikrama UI tests. Exit code is non-zero if anything fails,
# so this can gate a deploy:  tests/run.sh && git push
set -euo pipefail
cd "$(dirname "$0")"
export SHOTS_DIR="${SHOTS_DIR:-/tmp/parikrama-shots}"
rm -rf "$SHOTS_DIR"; mkdir -p "$SHOTS_DIR"
PAR=""; python3 -c "import xdist" 2>/dev/null && PAR="-n ${WORKERS:-4}"
python3 -m pytest -q -p no:cacheprovider $PAR "$@" test_site.py
echo "Screenshots for a visual check: $SHOTS_DIR"
