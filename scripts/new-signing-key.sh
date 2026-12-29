#!/usr/bin/env bash
# Schlüsselwechsel, Schritt 1: neuen Signierschlüssel erzeugen und sichern.
# Key rotation, step 1: create and back up a new signing key.
#
#   bash scripts/new-signing-key.sh <schlüsselordner>
#
# Im Projektordner ausführen, auf einem Rechner, der die Paketquelle mit
# setup.sh eingerichtet hat und mit "gh" bei GitHub angemeldet ist.
#
# Ergebnis:
#   <schlüsselordner>/ytmusic-desktop-signierschluessel-<datum>-PRIVAT.asc
#   <schlüsselordner>/ytmusic-desktop-signierschluessel-<datum>-oeffentlich.asc
#   GitHub-Secret APT_SIGNING_KEY_NEXT  (der neue private Schlüssel)
#   build/apt-keyring.asc               (alter + neuer öffentlicher Schlüssel)
#
# Danach signiert der Release-Ablauf mit beiden Schlüsseln, und das nächste
# Update trägt den neuen Schlüssel auf allen Rechnern ein. Abschluss später mit
# scripts/finish-key-rotation.sh (siehe RELEASING.md).
set -euo pipefail

DIR="${1:-}"
CURRENT="/etc/apt/keyrings/ytmusic-desktop.asc"
UID_NAME="YT Music Desktop Releases"

if [ -z "$DIR" ] || [ ! -d "$DIR" ]; then
  echo "Aufruf: bash $0 <schlüsselordner>   (der Ordner muss existieren)" >&2
  exit 2
fi
DIR="$(cd "$DIR" && pwd)"
if [ ! -f package.json ] || [ ! -d build ] || ! grep -q '"name": "ytmusic-desktop"' package.json; then
  echo "Bitte im Projektordner ytmusic-desktop ausführen." >&2
  exit 2
fi
if [ ! -s "$CURRENT" ]; then
  echo "$CURRENT fehlt – auf diesem Rechner ist die Paketquelle nicht eingerichtet." >&2
  exit 1
fi
command -v gh >/dev/null || { echo "Die GitHub-Kommandozeile (gh) fehlt: sudo apt install gh" >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Bitte zuerst anmelden: gh auth login" >&2; exit 1; }
if gh secret list | awk '{print $1}' | grep -qx APT_SIGNING_KEY_NEXT; then
  echo "Es läuft schon ein Schlüsselwechsel (Secret APT_SIGNING_KEY_NEXT existiert)." >&2
  echo "Erst abschließen (scripts/finish-key-rotation.sh) oder das Secret löschen." >&2
  exit 1
fi

primary_fprs() { awk -F: '/^(sec|pub):/ {p = 1; next} p && /^fpr:/ {print $10; p = 0}' | sort -u; }

STAMP="$(date +%Y-%m-%d)"
PRIV="$DIR/ytmusic-desktop-signierschluessel-$STAMP-PRIVAT.asc"
PUB="$DIR/ytmusic-desktop-signierschluessel-$STAMP-oeffentlich.asc"
if [ -e "$PRIV" ] || [ -e "$PUB" ]; then
  echo "$PRIV existiert schon – nichts überschrieben." >&2
  exit 1
fi

umask 077
GNUPGHOME="$(mktemp -d)"
export GNUPGHOME
trap 'gpgconf --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$GNUPGHOME"' EXIT

echo "==> Erzeuge den neuen Schlüssel …"
gpg --batch --quiet --passphrase '' --quick-gen-key "$UID_NAME" ed25519 sign never
NEW="$(gpg --batch --list-secret-keys --with-colons | primary_fprs)"

gpg --batch --armor --export-secret-keys "$NEW" > "$PRIV"
gpg --batch --armor --export "$NEW" > "$PUB"
chmod 600 "$PRIV"
chmod 644 "$PUB"
echo "    gesichert: $PRIV"

echo "==> Lege ihn bei GitHub als Secret APT_SIGNING_KEY_NEXT ab …"
gh secret set APT_SIGNING_KEY_NEXT < "$PRIV"

echo "==> Schreibe build/apt-keyring.asc (bisherige + neuer öffentlicher Schlüssel) …"
OLD="$(gpg --batch --show-keys --with-colons "$CURRENT" | primary_fprs)"
gpg --batch --quiet --import "$CURRENT" 2>/dev/null
# shellcheck disable=SC2086
gpg --batch --armor --export $OLD "$NEW" > build/apt-keyring.asc
umask 022
chmod 644 build/apt-keyring.asc
got="$(gpg --batch --show-keys --with-colons build/apt-keyring.asc | primary_fprs)"
want="$(printf '%s\n' $OLD "$NEW" | sort -u)"
[ "$got" = "$want" ] || { echo "build/apt-keyring.asc ist unvollständig – Abbruch." >&2; exit 1; }

echo
echo "Fertig."
echo "  bisheriger Schlüssel: $(echo $OLD)"
echo "  neuer Schlüssel:      $NEW"
echo
echo "Jetzt Version erhöhen und hochladen, das startet das Release:"
echo "  npm version patch --no-git-tag-version"
echo "  git add package.json package-lock.json build/apt-keyring.asc && git commit -m 'Schlüsselwechsel: neuer Signierschlüssel' && git push"
