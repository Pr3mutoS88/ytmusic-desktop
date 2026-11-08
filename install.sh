#!/usr/bin/env bash
# Baut YT Music Desktop und installiert es als .deb-Paket (Linux Mint / Ubuntu / Debian)

# Per Doppelklick gestartet (kein Terminal)? Dann selbst ein Terminal öffnen.
if [ ! -t 1 ] && [ -z "${YTM_IN_TERMINAL:-}" ]; then
  export YTM_IN_TERMINAL=1
  SELF="$(readlink -f "$0")"
  for term in x-terminal-emulator gnome-terminal mate-terminal xfce4-terminal konsole xterm; do
    if command -v "$term" >/dev/null 2>&1; then
      case "$term" in
        gnome-terminal) exec gnome-terminal -- bash "$SELF" ;;
        *)              exec "$term" -e bash "$SELF" ;;
      esac
    fi
  done
fi

pause_and_exit() {
  echo
  read -rp "Drücke Enter zum Schließen …" _ || true
  exit "${1:-0}"
}
trap 'echo; echo "!! Fehler in Zeile $LINENO – Installation abgebrochen."; pause_and_exit 1' ERR
set -eEuo pipefail

cd "$(dirname "$(readlink -f "$0")")"
echo "=== YT Music Desktop – Installation ==="
echo "Ordner: $(pwd)"
echo

echo "==> Prüfe Node.js …"
NODE_OK=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
  echo "    Gefunden: Node.js $(node --version)"
  [ "$NODE_MAJOR" -ge 20 ] && NODE_OK=1
fi

if [ "$NODE_OK" -ne 1 ]; then
  echo "    Node.js 20+ fehlt."
  echo
  echo "    Node.js kann über die offizielle Paketquelle von NodeSource installiert werden."
  echo "    Dafür wird ein Einrichtungsskript von https://deb.nodesource.com heruntergeladen"
  echo "    und mit Administratorrechten (sudo) ausgeführt. Es richtet die Paketquelle samt"
  echo "    Signaturschlüssel ein; danach wird Node.js 22 per apt installiert."
  echo
  echo "    Alternative ohne fremdes Skript: Node.js selbst installieren (https://nodejs.org)"
  echo "    und dieses Skript danach erneut starten."
  echo
  read -rp "    NodeSource-Paketquelle jetzt einrichten? [j/N] " ans
  if [[ "${ans:-N}" =~ ^[JjYy]$ ]]; then
    sudo apt update
    sudo apt install -y curl ca-certificates
    # Erst vollständig herunterladen, dann ausführen – nie direkt aus dem Netz in
    # die Shell leiten (ein abgebrochener Download würde sonst halb ausgeführt)
    SETUP="$(mktemp)"
    trap 'rm -f "$SETUP"' EXIT
    curl -fsSL --proto '=https' --tlsv1.2 https://deb.nodesource.com/setup_22.x -o "$SETUP"
    echo "    Heruntergeladen: $(wc -c < "$SETUP") Bytes, SHA-256 $(sha256sum "$SETUP" | cut -d' ' -f1)"
    sudo bash "$SETUP"
    sudo apt install -y nodejs
    echo "    Installiert: Node.js $(node --version)"
  else
    echo "    Abgebrochen – bitte Node.js 20+ installieren und das Skript erneut starten."
    pause_and_exit 1
  fi
fi

echo
if [ -f package-lock.json ]; then
  echo "==> Installiere Abhängigkeiten (npm ci, feste Versionen) …"
  npm ci --no-audit --no-fund
else
  echo "==> Installiere Abhängigkeiten (npm install) …"
  npm install --no-audit --no-fund
fi

echo
echo "==> Führe Tests aus …"
npm test

echo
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

echo "==> Baue .deb-Paket (das dauert ein paar Minuten) …"
build_with_retry

VERSION="$(node -p "require('./package.json').version")"
DEB="dist/ytmusic-desktop_${VERSION}_amd64.deb"
[ -f "$DEB" ] || DEB="$(ls -t dist/*.deb 2>/dev/null | head -n1)"
if [ -z "$DEB" ]; then
  echo "!! Kein .deb in dist/ gefunden."
  pause_and_exit 1
fi

echo
echo "==> Installiere $DEB (benötigt sudo) …"
sudo apt install -y --reinstall "./$DEB"

echo
echo "==> Aktualisiere Icon-Cache …"
sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true

# Alte Pakete aus früheren Builds aufräumen (nur das neueste behalten)
ls -t dist/*.deb 2>/dev/null | tail -n +2 | xargs -r rm -f

trap - ERR
echo
echo "Fertig! 'YT Music Desktop' ist jetzt im Startmenü unter Multimedia."
echo "Oder im Terminal starten mit: ytmusic-desktop"
pause_and_exit 0
