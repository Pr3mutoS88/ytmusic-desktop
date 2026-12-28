# YT Music Desktop

Inoffizieller Desktop-Client für YouTube Music unter Linux, gebaut mit Electron.

**Version 1.9.2** · Copyright © 2026 Maximilian Baumbach · [English](README.md)

**[Produktseite & Installation](https://pr3mutos88.github.io/ytmusic-desktop/)**

![Hauptfenster von YT Music Desktop mit der YouTube-Music-Startseite](docs/screenshots/hauptfenster.png)

> **Hinweis:** Dies ist ein unabhängiges, inoffizielles Projekt. Es steht in keiner
> Verbindung zu Google LLC oder YouTube und wird von diesen weder unterstützt noch
> gesponsert. „YouTube“ und „YouTube Music“ sind Marken der Google LLC. Die App zeigt
> lediglich die normale YouTube-Music-Webseite (music.youtube.com) in einem eigenen
> Fenster an. Sie blockiert keine Werbung, lädt keine Musik herunter und umgeht keine
> kostenpflichtigen Funktionen.

Albumcover sind in den Screenshots verpixelt.

## Funktionen

- **Tray-App:** lebt im Systembereich. Ein Klick aufs Tray-Symbol blendet das Fenster
  ein/aus; Schließen und Minimieren schicken es zurück in den Tray, die Musik läuft weiter.
- **Mini-Player** (`Strg+M`): kleines, immer obenliegendes Fenster mit Cover, Titel,
  anklickbarem Fortschrittsbalken und Steuerung. Merkt sich seine Position.
- **Benachrichtigungen:** kurz Titel, Interpret und Cover bei jedem Songwechsel (nur wenn
  das Hauptfenster im Hintergrund ist).
- **Sleep-Timer:** 15–90 Minuten oder „Ende des aktuellen Titels“, mit sanftem Ausblenden.
- **Pause bei Standby:** Beim Ruhezustand pausiert die Musik.
- **Last.fm-Scrobbling:** nach den Last.fm-Regeln, auch offline (wird nachgereicht).
- **Medientasten** und Sound-Applets der Desktop-Umgebung über MPRIS.
- **Nur Ton:** Musikvideos laufen als reiner Ton mit Titelbild; das Video wird nicht dekodiert
  und nur in kleinster Qualität geladen. Standardmäßig an, umschaltbar unter **Einstellungen**.
- **Autostart:** optional beim Anmelden still im Tray starten.
- **Deutsch und Englisch:** richtet sich nach der Systemsprache, umstellbar jederzeit unter
  **Einstellungen → Sprache / Language**. (YouTube Music selbst nutzt die Sprache des Google-Kontos.)
- **Robust:** Absturz-Erholung, Offline-Seite mit automatischem Neuverbinden,
  ausfallsicher gespeicherte Einstellungen, Protokolldatei zur Fehlersuche.

| Mini-Player | Last.fm-Scrobbling |
|---|---|
| ![Mini-Player mit Cover, Titel, Steuerung und Fortschrittsbalken (Beispieltitel)](docs/screenshots/mini-player.png) | ![Last.fm-Einstellungen: verbunden, Scrobbling aktiv (Beispielnutzer)](docs/screenshots/lastfm.png) |

## Installation

### Empfohlen: Paketquelle mit automatischen Updates

Einmal pro Rechner einrichten (Linux Mint / Ubuntu / Debian):

```bash
wget -qO /tmp/ytmusic-setup.sh https://pr3mutos88.github.io/ytmusic-desktop/setup.sh
less /tmp/ytmusic-setup.sh      # optional: Skript ansehen
sudo bash /tmp/ytmusic-setup.sh
```

Das Skript prüft den Signierschlüssel anhand seines Fingerprints, richtet die Paketquelle ein
und installiert die App. Eine bereits per `.deb` installierte Version wird dabei übernommen –
Anmeldung und Einstellungen bleiben erhalten.

Danach kommen neue Versionen wie bei jedem anderen Programm über die
**Aktualisierungsverwaltung** bzw. `sudo apt upgrade`. Ganz ohne Zutun:

```bash
sudo mintupdate-automation upgrade enable
```

### Einzelnes Paket

Das `.deb` von der Seite [Releases](../../releases) herunterladen und installieren:

```bash
sudo apt install ./ytmusic-desktop_<version>_amd64.deb
```

So installiert, gibt es **keine** automatischen Updates. Für andere Distributionen gibt es
zusätzlich ein `AppImage`.

> **AppImage unter Ubuntu 24.04 / Linux Mint 22:** AppImages starten dort wegen einer
> AppArmor-Einschränkung oft nicht. **Nicht** mit `--no-sandbox` umgehen – das schaltet die
> wichtigste Schutzschicht ab. Stattdessen das `.deb` verwenden.

### Selbst bauen

Benötigt Node.js 20 oder neuer.

```bash
git clone <repository-url> ytmusic-desktop
cd ytmusic-desktop
./build-deb.sh            # baut release/ytmusic-desktop_<version>_amd64.deb
# oder
bash install.sh           # baut und installiert in einem Schritt (Linux Mint / Ubuntu / Debian)
```

Ohne Installation ausprobieren: `npm install && npm start`

Gebaut wird mit `npm ci` exakt nach `package-lock.json`. Neuere Electron-Versionen kommen
deshalb **nicht** von selbst in einen lokalen Build – dafür `npm update` ausführen und die
geänderte `package-lock.json` übernehmen.

### Wie Updates entstehen

Electron erhält regelmäßig Sicherheitsupdates. Das Repository hält die App automatisch aktuell:

1. **Dependabot** prüft täglich auf neue Electron-Versionen derselben Hauptversion.
2. Der Workflow **Dependabot-Updates übernehmen** führt die Tests aus und übernimmt das Update.
3. Der Workflow **Release** baut nachts eine neue Version, legt ein GitHub-Release an und
   aktualisiert die signierte Paketquelle auf GitHub Pages.
4. Alle eingerichteten Rechner bekommen das Update über die Aktualisierungsverwaltung.

Neue Electron-*Hauptversionen* kommen als eigener Pull Request und werden von Hand geprüft.
Einrichtung und Betrieb der Pipeline: [RELEASING.md](RELEASING.md).

## Anmeldung – und was die App dabei tut

Google blockiert Anmeldungen in eingebetteten Browsern („Dieser Browser oder diese App
ist möglicherweise nicht sicher“). Die App bietet deshalb einen offen gelegten Umweg:

1. In **Firefox** wie gewohnt auf music.youtube.com anmelden.
2. In der App **Konto → Anmeldung aus Firefox übernehmen** wählen
   (Menü mit `Alt` einblenden; auch im Tray-Menü).

Was dabei genau passiert:

- Die App liest eine **Kopie** der Firefox-Datei `cookies.sqlite` aus deinem eigenen
  Benutzerordner.
- Nur Cookies für `youtube.com` und `google.*` werden in die eigene Browser-Sitzung der App
  übernommen. Dein Passwort wird weder gelesen noch gespeichert.
- **Es wird nichts verschickt.** Alles bleibt auf deinem Rechner.
- Das Anmeldefenster gibt sich gegenüber Google als Firefox aus, damit die normale
  Anmeldeseite überhaupt erscheint.

Bitte beachten: Damit die Anmeldung funktioniert, braucht die App die vollständigen
Google-Sitzungs-Cookies, nicht nur die von YouTube. Wer Zugriff auf dein Benutzerkonto hat,
könnte sie nutzen – genau wie bei Firefox, das dieselben Cookies speichert. Die Kopie der App
ist über den System-Schlüsselbund verschlüsselt.

Abmelden geht jederzeit über **Konto → Abmelden**; das löscht die Sitzung der App. Meldet
Google die App später ab, führt eine Benachrichtigung durch die Neuanmeldung.

## Last.fm

1. Kostenloses API-Konto anlegen: <https://www.last.fm/api/account/create>
   (beliebiger Anwendungsname, restliche Felder können leer bleiben).
2. In der App **Konto → Last.fm-Scrobbling einrichten …** öffnen, API-Key und Shared
   Secret eintragen, **Mit Last.fm verbinden**, im Browser erlauben, dann
   **Verbindung abschließen**.

Gescrobbelt wird ein Titel, wenn er länger als 30 Sekunden ist und mindestens zur Hälfte
(höchstens 4 Minuten) gehört wurde. Werbung wird ignoriert. Shared Secret und
Sitzungsschlüssel werden – sofern verfügbar – über den System-Schlüsselbund
(GNOME Keyring / KWallet) verschlüsselt.

## Tastenkürzel

| Kürzel | Aktion |
|---|---|
| `Strg+Shift+P` | Play / Pause |
| `Strg+Shift+N` | Nächster Titel |
| `Strg+Shift+B` | Vorheriger Titel |
| `Strg+M` | Mini-Player ein/aus |
| `Alt+←` / `Alt+→` | Zurück / Vor |
| `Strg+H` | Startseite |
| `Strg++` / `Strg+-` / `Strg+0` | Zoom |
| `Strg+Q` | Beenden |

## Fehlersuche

- **Protokoll:** Menü **Hilfe → Protokoll öffnen**
  (`~/.config/YT Music Desktop/logs/main.log`)
- **Einstellungsordner:** `~/.config/YT Music Desktop/`
- **Musik stockt oder puffert ständig auf einem älteren Rechner:** **Einstellungen → Nur Ton**
  eingeschaltet lassen (Standard). Wer Videos möchte: unter **Einstellungen → Leistung** den **Modus für ältere Rechner** auf *Immer an* stellen (er schaltet sich bei Prozessoren ohne
  AVX2, etwa vor 2013, oder mit zwei Kernen selbst ein). Videos kommen dann als H.264 bis 720p,
  das schaffen auch alte Prozessoren. Hilft das nicht, **Grafikbeschleunigung** abwählen und die
  App neu starten. Im Protokoll stehen erkannter Prozessor und Grafikkarte.
- **Icon nach Update unverändert:** `sudo gtk-update-icon-cache -f /usr/share/icons/hicolor`,
  dann ab- und wieder anmelden.

## Entwicklung

```
src/
  main.js              Einstiegspunkt
  login-preload.js     Anpassungen im Anmeldefenster
  lib/                 ein Modul pro Thema (Übersicht im Kopf von main.js)
  windows/mini/        Mini-Player-Oberfläche
  windows/lastfm/      Last.fm-Einstellungen
build/                 App-Icons
test/                  automatische Tests mit nachgebautem Electron
.github/workflows/     CI-Tests und Release-Builds
```

- `npm test` führt die Tests aus (ohne Bildschirm und ohne Electron-Download).
- `NODE_PATH=$(npm root -g) node test/media-session.browser.js` führt zusätzlich einen Test
  in echtem Chromium aus (benötigt Playwright).
- Releases entstehen automatisch (siehe „Wie Updates entstehen“). Für neue Funktionen die
  Version in `package.json` von Hand erhöhen – der nächste Release übernimmt sie.
  Sofort veröffentlichen: Actions → Release → „Run workflow“.
- `scripts/build-apt-repo.sh` erzeugt die signierte Paketquelle, `scripts/release-plan.sh`
  bestimmt die nächste Versionsnummer.

## Sicherheit

Sicherheitsmodell und Meldeweg für Sicherheitslücken: siehe [SECURITY.md](SECURITY.md).

## Deinstallation

```bash
sudo apt remove ytmusic-desktop
sudo rm -f /etc/apt/sources.list.d/ytmusic-desktop.sources /etc/apt/keyrings/ytmusic-desktop.asc
rm -f ~/.config/autostart/ytmusic-desktop.desktop
rm -rf ~/.config/"YT Music Desktop"   # optional: Sitzung und Einstellungen löschen
```

---

© 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

Eigentümer und Ersteller von Programm, Skripten und Produktseite ist Maximilian Baumbach. Der Quellcode ist zur Ansicht veröffentlicht; es wird keine Lizenz erteilt. Vervielfältigung, Weitergabe oder Veränderung – auch auszugsweise – nur mit schriftlicher Zustimmung des Eigentümers.

Für enthaltene Bausteine Dritter gelten deren eigene Lizenzen, siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
