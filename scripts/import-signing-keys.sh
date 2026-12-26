#!/usr/bin/env bash
# Lädt die Signierschlüssel für die Paketquelle und gibt ihre Fingerprints aus.
# Loads the repository signing keys and prints their fingerprints.
#
#   APT_SIGNING_KEY=… [APT_SIGNING_KEY_NEXT=…] scripts/import-signing-keys.sh [schlüsselbund]
#
# APT_SIGNING_KEY       aktueller privater Schlüssel (GitHub-Secret)
# APT_SIGNING_KEY_NEXT  nur während eines Schlüsselwechsels: der neue Schlüssel
#
# Sicherheitsprüfung: Der Schlüsselbund, den das App-Paket an die Rechner
# verteilt (build/apt-keyring.asc), muss genau die öffentlichen Teile dieser
# Schlüssel enthalten. Sonst könnten Rechner nach einem Update die Paketquelle
# nicht mehr prüfen – das Release bricht dann lieber ab.
set -euo pipefail

KEYRING="${1:-build/apt-keyring.asc}"

# Fingerprints der Hauptschlüssel (ohne Unterschlüssel), sortiert
primary_fprs() { awk -F: '/^(sec|pub):/ {p = 1; next} p && /^fpr:/ {print $10; p = 0}' | sort -u; }

if [ -z "${APT_SIGNING_KEY:-}" ]; then
  echo "::error::Secret APT_SIGNING_KEY fehlt – siehe RELEASING.md" >&2
  exit 1
fi

for var in APT_SIGNING_KEY APT_SIGNING_KEY_NEXT; do
  [ -n "${!var:-}" ] || continue
  printf '%s\n' "${!var}" | gpg --batch --quiet --import 2>/dev/null
done

secret="$(gpg --batch --list-secret-keys --with-colons | primary_fprs)"
if [ -z "$secret" ]; then
  echo "::error::Kein Signierschlüssel geladen – Secrets prüfen" >&2
  exit 1
fi

if [ ! -s "$KEYRING" ]; then
  echo "::error::$KEYRING fehlt – siehe RELEASING.md, Abschnitt Schlüsselwechsel" >&2
  exit 1
fi
shipped="$(gpg --batch --show-keys --with-colons "$KEYRING" 2>/dev/null | primary_fprs)"

if [ "$secret" != "$shipped" ]; then
  {
    echo "::error::$KEYRING passt nicht zu den Signierschlüsseln."
    echo "Secrets:         $(echo $secret)"
    echo "Schlüsselbund:   $(echo $shipped)"
    echo "Siehe RELEASING.md, Abschnitt Schlüsselwechsel."
  } >&2
  exit 1
fi

echo $secret
