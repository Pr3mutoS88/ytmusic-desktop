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

# Downloads von GitHub scheitern gelegentlich mit 5xx-Fehlern (z. B. 504) –
# dann bis zu 3 Versuche mit Pause. / GitHub downloads occasionally fail with 5xx – retry.
build_with_retry() {
  local attempt
  for attempt in 1 2 3; do
    if npm run dist:deb; then return 0; fi
    if [ "$attempt" -lt 3 ]; then
      echo "!! Build fehlgeschlagen (Versuch $attempt/3) – neuer Versuch in 30 Sekunden …"
      echo "!! Build failed (attempt $attempt/3) – retrying in 30 seconds …"
      sleep 30
    fi
  done
  return 1
}

echo "==> .deb bauen / building .deb"
build_with_retry

VERSION="$(node -p "require('./package.json').version")"
mkdir -p release
cp "dist/ytmusic-desktop_${VERSION}_amd64.deb" release/
( cd release && sha256sum "ytmusic-desktop_${VERSION}_amd64.deb" > "ytmusic-desktop_${VERSION}_amd64.deb.sha256" )

echo
echo "Fertig / Done: release/ytmusic-desktop_${VERSION}_amd64.deb"
echo "Installieren / Install: sudo apt install ./release/ytmusic-desktop_${VERSION}_amd64.deb"
