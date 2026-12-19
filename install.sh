#!/bin/bash
# Build and install the launcher without touching the running player.
set -euo pipefail
unset CDPATH
export PATH=/usr/bin:/bin:/usr/sbin:/sbin

usage() {
  printf '%s\n' './install.sh [安装目录]' '默认安装到 /Applications。仅安装，不启动。'
}
fail() { printf '%s\n' "$*" >&2; exit 1; }
directory=${1-/Applications}
if [[ $directory == --help || $directory == -h ]]; then usage; exit 0; fi
if [[ $# -gt 1 || -z $directory || $directory == -* ]]; then usage >&2; exit 2; fi

[[ $(uname -s) == Darwin ]] || fail '请在 Mac 上运行安装脚本。'
[[ $(sw_vers -productVersion | cut -d. -f1) -ge 13 ]] || fail '需要 macOS 13 或更高版本。'
xcode-select -p >/dev/null 2>&1 && xcrun --find swiftc >/dev/null 2>&1 ||
  fail '请先安装 Xcode 或 Command Line Tools。'

if [[ $directory != /* ]]; then directory="$PWD/$directory"; fi
mkdir -p "$directory" && [[ -w $directory ]] ||
  fail '目录不可写。可尝试 ./install.sh "$HOME/Applications"'
name=云音乐骰子.app
target="$directory/$name"
verify_launcher() {
  [[ ! -L $1 && -x "$1/Contents/MacOS/NCMDice" && -s "$1/Contents/Resources/shuffle.js" ]] &&
    [[ $(plutil -extract CFBundleIdentifier raw -o - "$1/Contents/Info.plist") == org.ncmdice.launcher ]] &&
    codesign --verify --deep --strict -R='identifier "org.ncmdice.launcher"' "$1"
}
previous=0
if [[ -e $target || -L $target ]]; then
  previous=$(stat -f %i "$target")
  verify_launcher "$target" || fail "已有同名项目，无法确认是有效的云音乐骰子，已保留 $target"
fi

# Build from a clean copy on the destination volume. No stale build artifacts
# or concurrent builds in the checkout can enter the installed bundle.
cd "$(dirname "$0")"
work=$(mktemp -d "$directory/.ncm-dice.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
cp -R Assets Sources Tools build.sh "$work/"
/bin/bash "$work/build.sh"
candidate="$work/build/$name"
verify_launcher "$candidate" || fail '构建产物校验失败，未更改现有应用。'

# Swap bundles in one filesystem operation, or refuse a first-install collision.
xcrun swift - "$candidate" "$target" "$previous" <<'SWIFT'
import Darwin
let args = CommandLine.arguments
let updating = args[3] != "0"
var info = stat()
if updating && (lstat(args[2], &info) != 0 || String(info.st_ino) != args[3]) {
    fputs("安装过程中目标发生变化，请重试。\n", stderr)
    exit(1)
}
let flags = UInt32(updating ? RENAME_SWAP : RENAME_EXCL)
guard renamex_np(args[1], args[2], flags) == 0 else {
    perror("安装失败")
    exit(1)
}
SWIFT
verify_launcher "$target" || {
  trap - EXIT
  fail "安装后校验失败，已保留临时目录 $work"
}
printf '已安装 %s\n' "$target"
