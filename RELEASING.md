# Releases & automatische Updates

*English summary: releases are fully automated. Dependabot merges Electron security updates
after green tests, a nightly workflow builds a new version and publishes a signed apt
repository on GitHub Pages. The one-time setup below is needed once per repository.*

## So läuft es

```
Electron-Sicherheitsupdate
        │  Dependabot (täglich 02:00)
        ▼
Pull Request „electron-sicher“ ──► Tests grün? ──► automatisch übernommen
        │  Release-Workflow (täglich 03:17 UTC)
        ▼
neue Version (z. B. 1.8.7) ──► GitHub-Release (.deb, AppImage, Prüfsummen)
                           └─► signierte apt-Paketquelle auf GitHub Pages
        │
        ▼
alle eingerichteten Rechner: Aktualisierungsverwaltung / apt upgrade
```

- Ein Release entsteht nur, wenn sich seit dem letzten Release etwas an `package.json`,
  `package-lock.json`, `src/` oder `build/` geändert hat.
- Die Versionsnummer zählt automatisch hoch (1.8.6 → 1.8.7). Wird `package.json` von Hand
  höher gesetzt (z. B. 1.9.0 für neue Funktionen), gilt diese Version.
- Neue Electron-**Hauptversionen** (z. B. 46) kommen als eigener Pull Request und werden
  **nicht** automatisch übernommen. Prüfen, testen, dann von Hand mergen.
- Sicherheitsprüfung: Schwachstellen in der App selbst stoppen jedes Release. Funde in
  Bauwerkzeugen (electron-builder) werden nur als Hinweis angezeigt.

## Einmalige Einrichtung

Alle Befehle im Projektordner ausführen. `GITHUB-NAME` durch deinen GitHub-Namen ersetzen.

### 1. GitHub-Kommandozeile installieren und anmelden

```bash
sudo apt install gh
gh auth login          # GitHub.com → HTTPS → im Browser anmelden
```

### 2. Repository anlegen und hochladen (öffentlich)

```bash
gh repo create GITHUB-NAME/ytmusic-desktop --public --source=. --push
git push --tags
```

### 3. Signierschlüssel für die Paketquelle erzeugen

Der Schlüssel unterschreibt die Paketquelle. Deine Rechner akzeptieren nur Pakete mit
dieser Unterschrift.

```bash
export GNUPGHOME="$(mktemp -d)"
gpg --batch --passphrase '' --quick-gen-key "YT Music Desktop Releases" ed25519 sign never
gpg --armor --export-secret-keys > ~/ytmusic-signierschluessel-PRIVAT.asc
gpg --fingerprint
gh secret set APT_SIGNING_KEY < ~/ytmusic-signierschluessel-PRIVAT.asc
rm -rf "$GNUPGHOME"; unset GNUPGHOME
```

**Wichtig:** `~/ytmusic-signierschluessel-PRIVAT.asc` sicher aufbewahren (USB-Stick,
Passwort-Manager) und danach vom Rechner löschen. Wer diese Datei hat, kann Updates für
deine Rechner signieren. Geht sie verloren, braucht es einen neuen Schlüssel – dann auf
jedem Rechner das Einrichtungsskript erneut ausführen.

### 4. GitHub Pages einschalten

```bash
gh api -X POST repos/GITHUB-NAME/ytmusic-desktop/pages -f build_type=workflow
```

(Alternativ im Browser: Settings → Pages → Source: **GitHub Actions**.)

### 5. Erstes Release starten

```bash
gh workflow run release.yml -f force=true
gh run watch
```

Danach ist die Paketquelle unter `https://GITHUB-NAME.github.io/ytmusic-desktop/` erreichbar.

### 6. Jeden Rechner einmal einrichten

```bash
wget -qO /tmp/ytmusic-setup.sh https://GITHUB-NAME.github.io/ytmusic-desktop/setup.sh
sudo bash /tmp/ytmusic-setup.sh
sudo mintupdate-automation upgrade enable   # optional: Updates ganz automatisch
```

## Im Betrieb

- **Sofort veröffentlichen** (z. B. nach einer Code-Änderung):
  `gh workflow run release.yml` – ohne Änderungen seit dem letzten Release mit `-f force=true`.
- **Status ansehen:** `gh run list` oder im Browser unter *Actions*.
- **Nach 60 Tagen ohne Aktivität** pausiert GitHub zeitgesteuerte Workflows in öffentlichen
  Repositories. Da Dependabot regelmäßig Updates übernimmt, passiert das in der Praxis nicht;
  falls doch: Actions → Release → „Enable workflow“.
- **Neue Electron-Hauptversion:** Pull Request von Dependabot lokal testen
  (`gh pr checkout <nr> && npm ci && npm test && npm start`), dann mergen.
