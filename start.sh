#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cd "$ROOT_DIR/backend"
php -S localhost:8080 -t public &

cd "$ROOT_DIR/frontend"
npm start

trap 'kill $(jobs -p) 2>/dev/null || true' EXIT