#!/bin/bash
set -eu
root=${TOOLS:-/tmp/buildrail}
export NSISDIR="$root/usr/share/nsis"
dest="$root/release"
mkdir -p "$dest/node_modules/koffi/src/koffi/src" "$dest/node_modules/@koromix" "$dest/extension"
npm run build
node_modules/.bin/esbuild boot.js --platform=node --format=cjs --external:koffi --bundle --minify --outfile="$dest/rail.cjs"
node_modules/.bin/esbuild vscode/source.cjs --platform=node --bundle --external:vscode --outfile=vscode/extension.cjs
cp vscode/extension.cjs vscode/package.json "$dest/extension/"
mkdir -p "$dest/dist"
cp -r dist/. "$dest/dist/"
cp "$root/node_modules/node-win-x64/bin/node.exe" "$dest/"
cp -r "$root/node_modules/@koromix/koffi-win32-x64" "$dest/node_modules/@koromix/"
cp node_modules/koffi/{index.cjs,package.json,LICENSE.txt} "$dest/node_modules/koffi/"
cp node_modules/koffi/src/koffi/index.cjs "$dest/node_modules/koffi/src/koffi/"
cp node_modules/koffi/src/koffi/src/static.cjs "$dest/node_modules/koffi/src/koffi/src/"
cat LICENSE NOTICE.txt > "$dest/NOTICE.txt"
for mode in Portable Setup; do
 "$root/usr/bin/makensis" -V2 -DVERSION="$(node -p "require('./package.json').version")" -DROOT="$dest" -DMODE=$mode -DOUT="$PWD/../shared" package.nsi
done
