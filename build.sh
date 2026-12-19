#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app=build/云音乐骰子.app
mkdir -p build/AppIcon.iconset "$app/Contents/"{MacOS,Resources}
cp Assets/Info.plist "$app/Contents/Info.plist"
xcrun swift Tools/Icon.swift build/AppIcon.iconset
iconutil -c icns build/AppIcon.iconset -o "$app/Contents/Resources/Dice.icns"
cp build/AppIcon.iconset/icon_256x256.png Assets/Icon.png
{
  echo '(() => { "use strict";'
  sed '/^if (typeof module /d' Sources/core.js
  cat Sources/settings.js Sources/plugin.js
  echo '})();'
} > "$app/Contents/Resources/shuffle.js"
xcrun swiftc -swift-version 5 -O -target "$(uname -m)-apple-macos13.0" Sources/*.swift -o "$app/Contents/MacOS/NCMDice"
codesign --force --sign - "$app"
codesign --verify --strict --deep "$app"
echo "Built $app"
