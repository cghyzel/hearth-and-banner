#!/bin/sh
# One process per part of the table, side by side.
d=$(mktemp -d); for i in 1 2 3; do npx vite-node scripts/simulate.ts -- $i > "$d/$i" 2>&1 & done; wait; cat "$d/1" "$d/2" "$d/3"
