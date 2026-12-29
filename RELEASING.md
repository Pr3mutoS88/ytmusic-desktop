# Releases & automatische Updates

*English summary: merging a new version into `main` publishes it. The release workflow builds
the package, creates the GitHub release and publishes a signed apt repository on GitHub Pages.
The one-time setup below is needed once per repository.*

## So läuft es

```
Änderung oder Sicherheitsupdate als Pull Request, Version in package.json erhöht
        │  Tests grün, Freigabe durch Zusammenführen
        ▼
Release-Workflow auf main ──► GitHub-Release (.deb, Prüfsummen)
                          └─► signierte apt-Paketquelle auf GitHub Pages
        │
        ▼
alle eingerichteten Rechner: Aktualisierungsverwaltung / apt upgrade
```

- Ein Release entsteht nur, wenn die Version in `package.json` neu ist. Ohne neue Version wird
  beim Zusammenführen nichts veröffentlicht.
- Version erhöhen: `npm version patch --no-git-tag-version` (ändert auch `package-lock.json`),
  dazu `CHANGELOG.md` und die Versionsangabe in beiden READMEs.
- Neue Electron-**Hauptversionen** (z. B. 46) kommen in einen eigenen Pull Request.
- Sicherheitsprüfung: Schwachstellen in der App selbst stoppen jedes Release. Funde in
  Bauwerkzeugen (electron-builder) werden nur als Hinweis angezeigt.

## Einmalige Einrichtung

Alle Befehle im Projektordner ausführen. `pr3mutos88` durch deinen GitHub-Namen ersetzen.

### 1. GitHub-Kommandozeile installieren und anmelden

```bash
sudo apt install gh
gh auth login          # GitHub.com → HTTPS → im Browser anmelden
```

### 2. Repository anlegen und hochladen (öffentlich)

```bash
gh repo create pr3mutos88/ytmusic-desktop --public --source=. --push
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
gpg --armor --export > build/apt-keyring.asc      # öffentlicher Teil, wird mit der App verteilt
git add build/apt-keyring.asc && git commit -m "Signierschlüssel" && git push
rm -rf "$GNUPGHOME"; unset GNUPGHOME
```

**Wichtig:** `~/ytmusic-signierschluessel-PRIVAT.asc` sicher aufbewahren (USB-Stick,
Passwort-Manager) und danach vom Rechner löschen. Wer diese Datei hat, kann Updates für
deine Rechner signieren. Geht sie verloren, braucht es einen neuen Schlüssel – dann auf
jedem Rechner das Einrichtungsskript erneut ausführen.

### 4. GitHub Pages einschalten

```bash
gh api -X POST repos/pr3mutos88/ytmusic-desktop/pages -f build_type=workflow
```

(Alternativ im Browser: Settings → Pages → Source: **GitHub Actions**.)

### 5. Erstes Release starten

```bash
gh workflow run release.yml
gh run watch
```

Danach ist die Paketquelle unter `https://pr3mutos88.github.io/ytmusic-desktop/` erreichbar.

### 6. Jeden Rechner einmal einrichten

```bash
wget -qO /tmp/ytmusic-setup.sh https://pr3mutos88.github.io/ytmusic-desktop/setup.sh
sudo bash /tmp/ytmusic-setup.sh
sudo mintupdate-automation upgrade enable   # optional: Updates ganz automatisch
```

## Signierschlüssel sichern und wechseln

Der private Schlüssel liegt als Secret `APT_SIGNING_KEY` bei GitHub. GitHub zeigt Secrets
nie wieder an – eine Sicherung gibt es nur, wenn sie beim Erzeugen angelegt wurde.
`build/apt-keyring.asc` enthält die öffentlichen Schlüssel; jedes App-Update schreibt sie
auf den Rechnern nach `/etc/apt/keyrings/ytmusic-desktop.asc`. Dadurch geht ein Wechsel
ohne Neueinrichtung der Rechner.

**Schritt 1 – neuen Schlüssel erzeugen** (im Projektordner, auf einem eingerichteten Rechner):

```bash
bash scripts/new-signing-key.sh ~/Pfad/zum/Schlüsselordner
npm version patch --no-git-tag-version
git add package.json package-lock.json build/apt-keyring.asc && git commit -m "Schlüsselwechsel: neuer Signierschlüssel" && git push
```

Das Skript legt den neuen Schlüssel als Datei im Ordner ab (`…-PRIVAT.asc` und
`…-oeffentlich.asc`), speichert ihn als Secret `APT_SIGNING_KEY_NEXT` und schreibt alten +
neuen öffentlichen Schlüssel nach `build/apt-keyring.asc`. Ab jetzt wird mit beiden
Schlüsseln signiert; das nächste Update trägt den neuen Schlüssel auf allen Rechnern ein.

**Schritt 2 – alten Schlüssel stilllegen**, erst wenn jeder Rechner das Update hat. Prüfen:

```bash
gpg --show-keys /etc/apt/keyrings/ytmusic-desktop.asc | grep -c '^pub'    # muss 2 sein
```

Dann:

```bash
bash scripts/finish-key-rotation.sh ~/Pfad/zum/Schlüsselordner/ytmusic-desktop-signierschluessel-DATUM-PRIVAT.asc
npm version patch --no-git-tag-version
git add package.json package-lock.json build/apt-keyring.asc && git commit -m "Schlüsselwechsel abgeschlossen" && git push
```

Ein Rechner, der Schritt 1 verpasst hat, lehnt danach Updates ab; dort einmal die
Einrichtung (`setup.sh`) erneut ausführen.

**Sicherheitsnetz:** Passen Secrets und `build/apt-keyring.asc` nicht zusammen, bricht jedes
Release ab (`scripts/import-signing-keys.sh`), statt Rechner auszusperren.

## Im Betrieb

- **Release wiederholen**, wenn ein Lauf vor dem Anlegen des Releases fehlgeschlagen ist:
  `gh workflow run release.yml`.
- **Status ansehen:** `gh run list` oder im Browser unter *Actions*.
- **Neue Electron-Hauptversion:** Pull Request vorher lokal testen
  (`gh pr checkout <nr> && npm ci && npm test && npm start`), dann zusammenführen.
