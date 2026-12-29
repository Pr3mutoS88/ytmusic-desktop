#!/usr/bin/env bash
# Schlüsselwechsel, Schritt 2: den alten Schlüssel stilllegen.
# Key rotation, step 2: retire the old key.
#
#   bash scripts/finish-key-rotation.sh <neuer-privater-schlüssel.asc>
#
# Erst ausführen, wenn ALLE Rechner das Update mit dem neuen Schlüssel haben.
# Prüfen auf jedem Rechner:
#   gpg --show-keys /etc/apt/keyrings/ytmusic-desktop.asc | grep -c '^pub'   → 2
#
# Danach gilt nur noch der neue Schlüssel: Secret APT_SIGNING_KEY wird ersetzt,
# APT_SIGNING_KEY_NEXT gelöscht, build/apt-keyring.asc enthält nur noch den
# neuen öffentlichen Schlüssel.
set -euo pipefail

PRIV="${1:-}"
if [ -z "$PRIV" ] || [ ! -s "$PRIV" ]; then
  echo "Aufruf: bash $0 <neuer-privater-schlüssel.asc>" >&2
  exit 2
fi
if [ ! -f package.json ] || ! grep -q '"name": "ytmusic-desktop"' package.json; then
  echo "Bitte im Projektordner ytmusic-desktop ausführen." >&2
  exit 2
fi
command -v gh >/dev/null || { echo "Die GitHub-Kommandozeile (gh) fehlt: sudo apt install gh" >&2; exit 1; }
if ! gh secret list | awk '{print $1}' | grep -qx APT_SIGNING_KEY_NEXT; then
  echo "Kein laufender Schlüsselwechsel (Secret APT_SIGNING_KEY_NEXT fehlt)." >&2
  exit 1
fi

primary_fprs() { awk -F: '/^(sec|pub):/ {p = 1; next} p && /^fpr:/ {print $10; p = 0}' | sort -u; }

GNUPGHOME="$(mktemp -d)"
export GNUPGHOME
trap 'gpgconf --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$GNUPGHOME"' EXIT

gpg --batch --quiet --import "$PRIV" 2>/dev/null
NEW="$(gpg --batch --list-secret-keys --with-colons | primary_fprs)"
if [ -z "$NEW" ] || [ "$(echo "$NEW" | wc -l)" -ne 1 ]; then
  echo "$PRIV enthält keinen (oder mehr als einen) privaten Schlüssel." >&2
  exit 1
fi
if ! gpg --batch --show-keys --with-colons build/apt-keyring.asc | primary_fprs | grep -qx "$NEW"; then
  echo "Dieser Schlüssel ($NEW) ist nicht der neue aus build/apt-keyring.asc – Abbruch." >&2
  exit 1
fi

echo "==> Neuer Schlüssel wird zum einzigen: $NEW"
gpg --batch --armor --export "$NEW" > build/apt-keyring.asc
gh secret set APT_SIGNING_KEY < "$PRIV"
gh secret delete APT_SIGNING_KEY_NEXT

echo
echo "Fertig. Jetzt sofort Version erhöhen und hochladen (bis dahin bricht ein Release sicher ab):"
echo "  npm version patch --no-git-tag-version"
echo "  git add package.json package-lock.json build/apt-keyring.asc && git commit -m 'Schlüsselwechsel abgeschlossen' && git push"
