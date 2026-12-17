#!/bin/sh
# Run in a disposable checkout. No global installation or remote Git operations.
set -eu
cd "$(dirname "$0")/.."
export NODE_OPTIONS=--unhandled-rejections=strict
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major !== 22 || minor < 15) throw Error("Requires Node >=22.15 <23"); console.log(process.version, process.platform, process.arch)'
npm_version=$(npm --version)
echo "npm $npm_version"
test "${npm_version%%.*}" -ge 10
npm ci
for plugin in stats dir box box-type modified-star
do
  echo "=== $plugin ==="
  npm --prefix "plugins/$plugin" ci
  npm --prefix "plugins/$plugin" run build
  npm --prefix "plugins/$plugin" test
done
echo '=== SVG ==='
npm run typecheck
npm test
npm run build
node --test tools/replay/compare.test.mjs
python3 tools/replay/verify-integration.py .
python3 tools/replay/verify-modes.py
echo '=== Git metrics ==='
node node_modules/vitest/vitest.mjs run --root tools/metrics
echo '=== SVG Outline ==='
npm --prefix extensions/svg-outline ci
npm --prefix extensions/svg-outline run check
echo 'All automated checks completed.'
