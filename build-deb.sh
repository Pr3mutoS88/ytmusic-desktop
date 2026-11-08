#!/usr/bin/env bash
# Baut nur das fertige .deb-Paket (ohne Installation) und legt es in release/ ab.
# Builds the finished .deb package only (no install) and puts it into release/.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

command -v node >/dev/null || { echo "Node.js 20+ wird benötigt / Node.js 20+ required"; exit 1; }

# Mit package-lock.json: exakt die festgeschriebenen Versionen (npm ci).
# With package-lock.json: exactly the pinned versions (npm ci).
if [ -f package-lock.json ]; then
  echo "==> npm ci (feste Versionen aus package-lock.json / pinned versions)"
  npm ci --no-audit --no-fund
else
  echo "==> npm install (erstellt package-lock.json / creates package-lock.json)"
  npm install --no-audit --no-fund
  echo "    Hinweis: package-lock.json wurde erstellt – bitte ins Repository übernehmen."
  echo "    Note: package-lock.json was created – please commit it to the repository."
fi

echo "==> Tests"
npm test

echo "==> .deb bauen / building .deb"
npm run dist:deb

VERSION="$(node -p "require('./package.json').version")"
mkdir -p release
cp "dist/ytmusic-desktop_${VERSION}_amd64.deb" release/
( cd release && sha256sum "ytmusic-desktop_${VERSION}_amd64.deb" > "ytmusic-desktop_${VERSION}_amd64.deb.sha256" )

echo
echo "Fertig / Done: release/ytmusic-desktop_${VERSION}_amd64.deb"
echo "Installieren / Install: sudo apt install ./release/ytmusic-desktop_${VERSION}_amd64.deb"
