#!/usr/bin/env bash
# Downloads the classic 8080 CPU exercisers (not redistributed with this project).
set -euo pipefail
mkdir -p .cache
[ -d .cache/8080 ] || git clone --depth 1 https://github.com/superzazu/8080 .cache/8080
