#!/usr/bin/env bash
# Copies the cart-app fixture into the case's working directory and commits it,
# so each case starts from a clean git repository on main.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp -R "$here/cart-app/." .
git init -q -b main 2>/dev/null || { git init -q && git checkout -q -b main; }
git add -A
git -c user.name=eval -c user.email=eval@example.invalid commit -qm "chore: initial cart-app"
