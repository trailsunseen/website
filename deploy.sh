#!/usr/bin/env bash
# Publish the site only if every UI test passes.
#   ./deploy.sh "what changed"
set -euo pipefail
cd "$(dirname "$0")"
tests/run.sh
git add -A
git commit -q -m "${1:-Update site}" || true
git push origin main
