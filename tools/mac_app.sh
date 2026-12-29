#!/bin/sh
# Builds "Knuckle Route.app" (a native window around dist/knuckle-route.html) and installs it.
# Usage: tools/mac_app.sh [install dir ...]   default: ~/Applications and ~/Desktop
# Needs only the Xcode command line tools (swiftc). Quit the app before running.
set -eu
cd "$(dirname "$0")/.."
python3 build.py
OUT=build/macapp; APP="$OUT/Knuckle Route.app"; C="$APP/Contents"
rm -rf "$APP"; mkdir -p "$C/MacOS" "$C/Resources" "$OUT/AppIcon.iconset"

swiftc -O tools/macapp/main.swift -o "$C/MacOS/KnuckleRoute"
swiftc tools/macapp/icon.swift -o "$OUT/mkicon" && "$OUT/mkicon" "$OUT/icon.png"
for s in 16 32 128 256 512; do
  sips -z $s $s "$OUT/icon.png" --out "$OUT/AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) "$OUT/icon.png" --out "$OUT/AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$OUT/AppIcon.iconset" -o "$C/Resources/AppIcon.icns"
cp dist/knuckle-route.html "$C/Resources/"
cat > "$C/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>KnuckleRoute</string>
<key>CFBundleIdentifier</key><string>local.knuckle-route</string>
<key>CFBundleName</key><string>Knuckle Route</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>$(git rev-parse --short HEAD 2>/dev/null || echo dev)</string>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
PLIST
xattr -cr "$APP"; codesign --force -s - "$APP"

[ $# -gt 0 ] || set -- "$HOME/Applications" "$HOME/Desktop"
for D in "$@"; do
  mkdir -p "$D"; T="$D/Knuckle Route.app"
  # replace the bundle's contents in place (keeps the Dock and Finder pointing at it)
  ditto "$APP" "$T"; cp "$C/MacOS/KnuckleRoute" "$T/Contents/MacOS/"; xattr -cr "$T"; codesign --force -s - "$T"; touch "$T"
  echo "installed: $T"
done
