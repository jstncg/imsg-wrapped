#!/bin/bash
# All checks, on made-up chats. Nothing shows up on the screen, and your own texts are not read. About ten minutes.
# It downloads two test browsers. The test copy of the app has an identifier of its own, and leaves its settings in ~/Library/WebKit.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v ffmpeg >/dev/null || { echo "The check of the video needs ffmpeg: brew install ffmpeg"; exit 1; }
[ -d node_modules/playwright ] || npm ci --no-audit --no-fund --loglevel=error
npx playwright install chromium webkit >/dev/null
npm run --silent numbers # every number and every sentence
npm run --silent e2e     # the page in two browsers
npm run --silent mac:e2e # the app
npm run --silent mac:doors # what another program could try, to read the texts through it
echo "all checks passed"
