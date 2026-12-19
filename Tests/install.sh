#!/bin/bash
# Exercise the real build and installer in a disposable checkout, never /Applications.
set -euo pipefail
unset CDPATH
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/ncm-dice-test.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir "$work/project"
cp -R Assets Sources Tools build.sh install.sh "$work/project/"
cd "$work"
directory="临时 Applications"
app="$directory/云音乐骰子.app"
expect_refusal() {
  if ./project/install.sh "$directory" >install.log 2>&1; then
    echo "Unexpected installation success" >&2
    exit 1
  fi
  if grep -q unexpected-build install.log; then
    echo "An invalid target should stop the installer before the build" >&2
    exit 1
  fi
}

./project/install.sh "$directory"
codesign --verify --deep --strict -R='identifier "org.ncmdice.launcher"' "$app"
printf '\n// installation-test\n' >> project/Sources/settings.js
./project/install.sh "$PWD/$directory"
grep -q installation-test "$app/Contents/Resources/shuffle.js"
[[ ! -e project/build ]]

# An interrupted build must not change the verified installation.
printf 'exit 1\n' > project/build.sh
expect_refusal
codesign --verify --deep --strict "$app"
grep -q installation-test "$app/Contents/Resources/shuffle.js"
[[ $(find "$directory" -name '.ncm-dice.*' | wc -l) -eq 0 ]]

# Refuse links, a different signed app and a modified bundle *before* building.
printf 'echo unexpected-build\nexit 1\n' > project/build.sh
mv "$app" original.app
ln -s "$PWD/original.app" "$app"
expect_refusal
[[ -L $app ]]
unlink "$app"
cp -R original.app "$app"
codesign --force --sign - -i org.example.different "$app"
expect_refusal
codesign --verify --strict -R='identifier "org.example.different"' "$app"
mv "$app" unrelated.app
mv original.app "$app"
echo changed >> "$app/Contents/Resources/shuffle.js"
expect_refusal
grep -q changed "$app/Contents/Resources/shuffle.js"
echo 'Installer, upgrade, build failure and collision protection passed'
