#!/bin/sh
# Rebuilds everything Clatter-related that is embedded in ppplayer.html, then embeds it.
#   sh tools/build-clatter.sh
# Needs Node 22+ and network access for `npx esbuild` (pinned below).
#
# Copyright (C) 2026 Sergio Caruso. SPDX-License-Identifier: GPL-3.0-only
set -e
cd "$(dirname "$0")/.."
ESB="npx --yes esbuild@0.25.0"
BANNER='/* PPPlayer: bundle of CLATTER (Copyright (C) 2026 The CLATTER contributors, GPL-3.0-only) code, unchanged, built from clatter/src. Contains parts of the Erica Synths LXR-02 firmware (Copyright (C) 2012-2026 Erica Synths, GPL-3.0-only with additional terms). Not an Erica Synths product. See NOTICE.md. */'
TMP="$(mktemp -d)"

echo "1/4 the firmware's init kit, read from the engine"
$ESB clatter/src/init-kit-entry.js --bundle --platform=node --format=esm --outfile="$TMP/init-kit.mjs" --log-level=warning
node "$TMP/init-kit.mjs" clatter/lxr.wasm > clatter/src/init-kit.json

echo "2/4 generators (kit, rhythm, styles, seeds)"
$ESB clatter/src/entry-logic.js --bundle --format=iife --global-name=ClatterLogic --minify --legal-comments=none \
  --banner:js="$BANNER" --outfile=clatter/clatter-logic.js --log-level=warning

echo "3/4 kit-check worker (renders each voice in the engine, away from the main thread)"
$ESB clatter/src/sound/kitWorker.ts --bundle --format=iife --minify --legal-comments=none \
  --banner:js="$BANNER" --outfile=clatter/clatter-kitworker.js --log-level=warning

echo "4/4 embed into ppplayer.html"
python3 tools/inline-clatter.py
rm -rf "$TMP"
