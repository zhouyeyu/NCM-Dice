#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
swiftc -swift-version 5 Sources/Connection.swift Tests/Smoke.swift -o build/smoke
node Tests/handshake.cjs
node Tests/player.cjs
