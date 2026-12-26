#!/usr/bin/env bash
# Richtet die Paketquelle für YT Music Desktop ein und installiert die App.
# Sets up the YT Music Desktop package repository and installs the app.
#
# Einmalig pro Rechner (Linux Mint / Ubuntu / Debian):
#   sudo bash setup.sh
#
# Danach kommen Updates automatisch über die Aktualisierungsverwaltung
# bzw. "sudo apt upgrade".
set -euo pipefail

REPO_URL="@REPO_URL@"
FINGERPRINT="@FINGERPRINT@"   # ein oder mehrere (während eines Schlüsselwechsels)
KEYRING="/etc/apt/keyrings/ytmusic-desktop.asc"
SOURCES="/etc/apt/sources.list.d/ytmusic-desktop.sources"

if [ "$(id -u)" -ne 0 ]; then
  echo "Bitte mit Administratorrechten ausführen: sudo bash $0"
  exit 1
fi

if ! command -v gpg >/dev/null 2>&1; then
  apt-get update
  apt-get install -y gnupg
fi

download() { # <url> <ziel>
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --proto '=https' --tlsv1.2 "$1" -o "$2"
  else
    wget -q --https-only --secure-protocol=TLSv1_2 -O "$2" "$1"
  fi
}

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

echo "==> Lade den Signierschlüssel …"
download "$REPO_URL/ytmusic-desktop.asc" "$tmp/key.asc"

# Nur die erwarteten Schlüssel akzeptieren – genau diese, keinen mehr
expected="$(printf '%s\n' $FINGERPRINT | sort -u)"
actual="$(gpg --batch --show-keys --with-colons "$tmp/key.asc" 2>/dev/null \
  | awk -F: '/^(sec|pub):/ {p = 1; next} p && /^fpr:/ {print $10; p = 0}' | sort -u)"
if [ -z "$actual" ] || [ "$actual" != "$expected" ]; then
  echo "!! Der Schlüssel passt nicht zum erwarteten Fingerprint – Abbruch."
  echo "   erwartet: $(echo $expected)"
  echo "   erhalten: $(echo ${actual:-(keiner)})"
  exit 1
fi
echo "    Fingerprint geprüft: $(echo $expected)"

install -d -m 0755 /etc/apt/keyrings
install -m 0644 "$tmp/key.asc" "$KEYRING"

echo "==> Richte die Paketquelle ein …"
cat > "$SOURCES" <<EOF
Types: deb
URIs: $REPO_URL
Suites: stable
Components: main
Architectures: amd64
Signed-By: $KEYRING
EOF
chmod 0644 "$SOURCES"

echo "==> Aktualisiere die Paketlisten …"
apt-get update

# apt meldet eine nicht erreichbare Paketquelle nur als Warnung – deshalb
# ausdrücklich prüfen, ob unsere Quelle angekommen ist und ein Paket anbietet
# (Ausgabe erst einsammeln: "grep -q" in einer Pipe würde mit pipefail
#  ausgerechnet bei einem Treffer einen Fehler melden)
policy="$(apt-cache policy ytmusic-desktop 2>/dev/null || true)"
if ! grep -qF "$REPO_URL" <<<"$policy"; then
  echo
  echo "!! Die Paketquelle konnte nicht geladen werden ($REPO_URL)."
  echo "   Bitte Internetverbindung prüfen und das Skript erneut starten."
  echo "   Details: sudo apt-get update"
  exit 1
fi

echo "==> Installiere bzw. aktualisiere YT Music Desktop …"
apt-get install -y ytmusic-desktop
echo "    Installiert: $(dpkg-query -W -f='${Version}' ytmusic-desktop)"

echo
echo "Fertig. Updates kommen ab jetzt über die Aktualisierungsverwaltung."
echo "Ganz automatisch (Linux Mint):  sudo mintupdate-automation upgrade enable"
echo "Entfernen der Paketquelle:      sudo rm $SOURCES $KEYRING"
