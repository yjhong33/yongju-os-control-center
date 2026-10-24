#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);if(major<22||(major===22&&minor<13))throw Error("Node >=22.13.0 required")'
export WRANGLER_SEND_METRICS=false CLOUDFLARE_CF_FETCH_ENABLED=false
if command -v corepack >/dev/null; then
  cloud_pnpm=(corepack pnpm)
else
  cloud_pnpm=(pnpm)
fi
[[ "$("${cloud_pnpm[@]}" --version)" == 11.25.0 ]] || { echo 'pnpm 11.25.0 required'; exit 1; }
"${cloud_pnpm[@]}" install --frozen-lockfile
if [[ "${1:-}" == --browser ]]; then
  mkdir -p .sites-runtime/cloud-tools
  if [[ ! -f .sites-runtime/cloud-tools/node_modules/playwright/package.json ]] || ! node -e 'if(JSON.parse(require("node:fs").readFileSync(".sites-runtime/cloud-tools/node_modules/playwright/package.json")).version!=="1.64.1")process.exit(1)'; then
    npm install --prefix .sites-runtime/cloud-tools --no-save --package-lock=false --ignore-scripts playwright@1.64.1
  fi
  node .sites-runtime/cloud-tools/node_modules/playwright/cli.js install chromium
fi
echo 'Local development dependencies ready. No deployment or real database access performed.'
