#!/usr/bin/env bash
# Erzeugt aus fertigen .deb-Paketen eine signierte apt-Paketquelle.
# Creates a signed apt repository from finished .deb packages.
#
#   scripts/build-apt-repo.sh <deb-ordner> <ziel-ordner> <basis-url> <gpg-fingerprints> [repo-url]
#
# <gpg-fingerprints>: ein Fingerprint oder mehrere, durch Leerzeichen getrennt
# (während eines Schlüsselwechsels wird mit beiden Schlüsseln signiert).
#
# Ergebnis (wird z. B. auf GitHub Pages veröffentlicht):
#   pool/main/*.deb
#   dists/stable/main/binary-amd64/Packages(.gz)
#   dists/stable/Release, InRelease (signiert), Release.gpg
#   ytmusic-desktop.asc   öffentliche Schlüssel
#   setup.sh              Einrichtung pro Rechner (URL + Fingerprint eingesetzt)
#   index.html, img/      Produktseite mit Screenshots (scripts/site-template.html,
#                         docs/screenshots/)
#
# Benötigt: dpkg-scanpackages (dpkg-dev), gzip, gpg mit dem geheimen Schlüssel.
set -euo pipefail

if [ "$#" -lt 4 ] || [ "$#" -gt 5 ]; then
  echo "Aufruf: $0 <deb-ordner> <ziel-ordner> <basis-url> <gpg-fingerprints> [repo-url]" >&2
  exit 2
fi

DEB_DIR="$1"
OUT="$2"
BASE_URL="${3%/}"
read -r -a FPRS <<<"${4//,/ }"
REPO_URL="${5:-https://github.com}"
REPO_URL="${REPO_URL%/}"
SUITE="stable"
COMPONENT="main"
ARCH="amd64"
HERE="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"

case "$BASE_URL" in
  https://*) ;;
  *) echo "Basis-URL muss mit https:// beginnen: $BASE_URL" >&2; exit 2 ;;
esac
if [ "${#FPRS[@]}" -eq 0 ]; then
  echo "Mindestens ein Fingerprint nötig" >&2
  exit 2
fi
for f in "${FPRS[@]}"; do
  if ! [[ "$f" =~ ^[0-9A-F]{40}$ ]]; then
    echo "Fingerprint muss aus 40 Hex-Zeichen (Großbuchstaben) bestehen: $f" >&2
    exit 2
  fi
done
FPR_LIST="$(printf '%s\n' "${FPRS[@]}" | sort -u)"
FPR_TEXT="$(echo $FPR_LIST)"
SIGNERS=()
for f in $FPR_LIST; do SIGNERS+=(--local-user "$f"); done
primary_fprs() { awk -F: '/^(sec|pub):/ {p = 1; next} p && /^fpr:/ {print $10; p = 0}' | sort -u; }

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

  gpg --batch --yes "${SIGNERS[@]}" --digest-algo SHA512 --clearsign -o InRelease Release
  gpg --batch --yes "${SIGNERS[@]}" --digest-algo SHA512 -abs -o Release.gpg Release
)

# Öffentlicher Schlüssel
# shellcheck disable=SC2086
gpg --batch --armor --export $FPR_LIST > "$OUT/ytmusic-desktop.asc"
exported="$(gpg --batch --show-keys --with-colons "$OUT/ytmusic-desktop.asc" | primary_fprs)"
if [ "$exported" != "$FPR_LIST" ]; then
  echo "Exportierte Schlüssel passen nicht zu den Fingerprints ($(echo $exported) ≠ $FPR_TEXT)" >&2
  exit 1
fi

# Einrichtungsskript mit eingesetzter URL und Fingerprint
sed -e "s#@REPO_URL@#${BASE_URL}#g" -e "s#@FINGERPRINT@#${FPR_TEXT}#g" \
  "$HERE/setup-apt-template.sh" > "$OUT/setup.sh"
chmod 0644 "$OUT/setup.sh"

# Produktseite mit Screenshots
VERSION="$(dpkg-deb -f "${debs[0]}" Version)"
sed -e "s#@VERSION@#${VERSION}#g" -e "s#@BASE_URL@#${BASE_URL}#g" \
    -e "s#@REPO_URL@#${REPO_URL}#g" -e "s#@FINGERPRINT@#${FPR_TEXT}#g" \
  "$HERE/site-template.html" > "$OUT/index.html"
if grep -q '@[A-Z_]*@' "$OUT/index.html"; then
  echo "Produktseite enthält noch Platzhalter" >&2
  exit 1
fi
SHOTS="$HERE/../docs/screenshots"
if [ -d "$SHOTS" ]; then
  mkdir -p "$OUT/img"
  cp -- "$SHOTS"/*.png "$OUT/img/"
fi

echo "Paketquelle erstellt: $OUT (Version $VERSION, Schlüssel $FPR_TEXT)"
