#!/usr/bin/env bash
# Entscheidet, ob ein neues Release nötig ist, und welche Version es bekommt.
# Ausgabe: publish=true|false und version=X.Y.Z (für $GITHUB_OUTPUT).
#
# Regeln:
# - Noch kein Tag v*: Version aus package.json.
# - Seit dem letzten Tag keine Änderung an App oder Abhängigkeiten
#   (package.json, package-lock.json, src/, build/) und FORCE≠true: nichts tun.
# - Sonst: die höhere von (package.json-Version) und (letzter Tag + 1 Patch).
#   So zählen automatische Releases hoch, und eine von Hand erhöhte Version
#   in package.json (z. B. für neue Funktionen) hat Vorrang.
set -euo pipefail

FORCE="${FORCE:-false}"
pkg="$(node -p "require('./package.json').version")"
last_tag="$(git tag --list 'v[0-9]*' --sort=-v:refname | head -n1)"

if [ -z "$last_tag" ]; then
  echo "publish=true"
  echo "version=$pkg"
  exit 0
fi

changes="$(git diff --name-only "$last_tag" HEAD -- package.json package-lock.json src build)"
if [ -z "$changes" ] && [ "$FORCE" != "true" ]; then
  echo "publish=false"
  echo "version=${last_tag#v}"
  exit 0
fi

next="$(node -e '
  const parse = (v) => v.split(".").map(Number);
  const [pkg, last] = process.argv.slice(1).map(parse);
  const bumped = [last[0], last[1], last[2] + 1];
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  console.log((cmp(pkg, bumped) > 0 ? pkg : bumped).join("."));
' "$pkg" "${last_tag#v}")"

echo "publish=true"
echo "version=$next"
