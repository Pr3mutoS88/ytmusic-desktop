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
  read -rp "    Jetzt Node.js 22 installieren (benötigt sudo)? [J/n] " ans
  if [[ "${ans:-J}" =~ ^[JjYy]$ ]]; then
    sudo apt update
    sudo apt install -y curl ca-certificates
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt install -y nodejs
    echo "    Installiert: Node.js $(node --version)"
  else
    echo "    Abgebrochen – ohne Node.js geht es nicht."
    pause_and_exit 1
  fi
fi

echo
echo "==> Installiere Abhängigkeiten (npm install) …"
npm install --no-audit --no-fund

echo
echo "==> Führe Tests aus …"
npm test

echo
echo "==> Baue .deb-Paket (das dauert ein paar Minuten) …"
npm run dist:deb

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
