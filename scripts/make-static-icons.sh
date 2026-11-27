#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# ImageMagick; crop the existing Hangar Forge symbol, excluding the wordmark.
# Keep the full, unmodified source for provenance.
source=client/public/branding/hangar-forge.png
symbol=client/public/branding/hangar-forge-symbol.png
convert "$source" -crop 360x350+80+190 +repage "$symbol"

make_icon() {
  local size=$1 path=$2
  local inset=$((size * 80 / 100))
  convert "$symbol" -resize "${inset}x${inset}" \
    -background '#060a10' -gravity center -extent "${size}x${size}" "$path"
}

make_icon 192 client/public/icon-192.png
make_icon 512 client/public/icon-512.png
make_icon 512 desktop/build/icon.png
make_icon 71 docs/store/icono-71.png
make_icon 150 docs/store/icono-150.png
make_icon 300 docs/store/icono-300.png
