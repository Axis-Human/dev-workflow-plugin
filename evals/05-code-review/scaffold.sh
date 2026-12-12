#!/usr/bin/env bash
set -euo pipefail
bash "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../fixtures/setup.sh"

# Leave an uncommitted change with a planted bug: the discount is no longer rounded.
sed -i.bak "s/return totalCents - Math.floor(totalCents \* rate);/return totalCents - totalCents * rate;/" src/cart.js && rm src/cart.js.bak
printf "\nconst DISCOUNTS_EXTRA = { WELCOME: 0.15 };\nObject.assign(DISCOUNTS, DISCOUNTS_EXTRA);\n" >> src/cart.js
grep -q "totalCents - totalCents \* rate" src/cart.js
