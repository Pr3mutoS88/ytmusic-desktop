#!/usr/bin/env bash
# Erzeugt aus fertigen .deb-Paketen eine signierte apt-Paketquelle.
# Creates a signed apt repository from finished .deb packages.
#
#   scripts/build-apt-repo.sh <deb-ordner> <ziel-ordner> <basis-url> <gpg-fingerprint>
#
# Ergebnis (wird z. B. auf GitHub Pages veröffentlicht):
#   pool/main/*.deb
#   dists/stable/main/binary-amd64/Packages(.gz)
#   dists/stable/Release, InRelease (signiert), Release.gpg
#   ytmusic-desktop.asc   öffentlicher Schlüssel
#   setup.sh              Einrichtung pro Rechner (URL + Fingerprint eingesetzt)
#   index.html            kurze Anleitung
#
# Benötigt: dpkg-scanpackages (dpkg-dev), gzip, gpg mit dem geheimen Schlüssel.
set -euo pipefail

if [ "$#" -ne 4 ]; then
  echo "Aufruf: $0 <deb-ordner> <ziel-ordner> <basis-url> <gpg-fingerprint>" >&2
  exit 2
fi

DEB_DIR="$1"
OUT="$2"
BASE_URL="${3%/}"
FPR="$4"
SUITE="stable"
COMPONENT="main"
ARCH="amd64"
HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"

case "$BASE_URL" in
  https://*) ;;
  *) echo "Basis-URL muss mit https:// beginnen: $BASE_URL" >&2; exit 2 ;;
esac
if ! [[ "$FPR" =~ ^[0-9A-F]{40}$ ]]; then
  echo "Fingerprint muss aus 40 Hex-Zeichen (Großbuchstaben) bestehen: $FPR" >&2
  exit 2
fi

shopt -s nullglob
debs=("$DEB_DIR"/*.deb)
if [ "${#debs[@]}" -eq 0 ]; then
  echo "Keine .deb-Dateien in $DEB_DIR" >&2
  exit 1
fi

rm -rf "$OUT"
mkdir -p "$OUT/pool/$COMPONENT" "$OUT/dists/$SUITE/$COMPONENT/binary-$ARCH"
cp -- "${debs[@]}" "$OUT/pool/$COMPONENT/"

# Paketliste (Pfade relativ zur Wurzel der Paketquelle)
( cd "$OUT" && dpkg-scanpackages --multiversion "pool" /dev/null \
    > "dists/$SUITE/$COMPONENT/binary-$ARCH/Packages" )
gzip -9nk "$OUT/dists/$SUITE/$COMPONENT/binary-$ARCH/Packages"

# Release-Datei mit Prüfsummen
(
  cd "$OUT/dists/$SUITE"
  files=("$COMPONENT/binary-$ARCH/Packages" "$COMPONENT/binary-$ARCH/Packages.gz")
  {
    echo "Origin: YT Music Desktop"
    echo "Label: YT Music Desktop"
    echo "Suite: $SUITE"
    echo "Codename: $SUITE"
    echo "Date: $(LC_ALL=C date -Ru)"
    echo "Architectures: $ARCH"
    echo "Components: $COMPONENT"
    echo "Description: Paketquelle für YT Music Desktop / package repository for YT Music Desktop"
    echo "MD5Sum:"
    for f in "${files[@]}"; do printf ' %s %s %s\n' "$(md5sum "$f" | cut -d' ' -f1)" "$(stat -c%s "$f")" "$f"; done
    echo "SHA256:"
    for f in "${files[@]}"; do printf ' %s %s %s\n' "$(sha256sum "$f" | cut -d' ' -f1)" "$(stat -c%s "$f")" "$f"; done
  } > Release

  gpg --batch --yes --local-user "$FPR" --digest-algo SHA512 --clearsign -o InRelease Release
  gpg --batch --yes --local-user "$FPR" --digest-algo SHA512 -abs -o Release.gpg Release
)

# Öffentlicher Schlüssel
gpg --batch --armor --export "$FPR" > "$OUT/ytmusic-desktop.asc"
exported="$(gpg --batch --show-keys --with-colons "$OUT/ytmusic-desktop.asc" | awk -F: '/^fpr:/ {print $10; exit}')"
if [ "$exported" != "$FPR" ]; then
  echo "Exportierter Schlüssel passt nicht zum Fingerprint ($exported ≠ $FPR)" >&2
  exit 1
fi

# Einrichtungsskript mit eingesetzter URL und Fingerprint
sed -e "s#@REPO_URL@#${BASE_URL}#g" -e "s#@FINGERPRINT@#${FPR}#g" \
  "$HERE/setup-apt-template.sh" > "$OUT/setup.sh"
chmod 0644 "$OUT/setup.sh"

# Kurze Startseite
VERSION="$(dpkg-deb -f "${debs[0]}" Version)"
cat > "$OUT/index.html" <<EOF
<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>YT Music Desktop – Paketquelle</title>
<style>
  body{font-family:system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;line-height:1.5;background:#fbfbf8;color:#1a1a1a}
  pre{background:#14161a;color:#f2efea;padding:1rem;border-radius:8px;overflow-x:auto}
  code{font-family:ui-monospace,monospace}
  @media (prefers-color-scheme:dark){body{background:#121214;color:#f2efea}}
</style></head><body>
<h1>YT Music Desktop – Paketquelle</h1>
<p>Aktuelle Version: <b>${VERSION}</b></p>
<h2>Einmalig pro Rechner einrichten</h2>
<pre><code>wget -qO /tmp/ytmusic-setup.sh ${BASE_URL}/setup.sh
less /tmp/ytmusic-setup.sh      # optional: Skript ansehen
sudo bash /tmp/ytmusic-setup.sh</code></pre>
<p>Danach kommen Updates über die Aktualisierungsverwaltung bzw. <code>sudo apt upgrade</code>.</p>
<p>Fingerprint des Signierschlüssels:<br><code>${FPR}</code></p>
<p>Inoffizielles Projekt, nicht mit Google oder YouTube verbunden.</p>
</body></html>
EOF

echo "Paketquelle erstellt: $OUT (Version $VERSION, Schlüssel $FPR)"
