# YT Music Desktop

Inoffizieller Desktop-Client für YouTube Music unter Linux, gebaut mit Electron.

**Version 1.8.5** · © 2026 Maximilian Baumbach · [MIT-Lizenz](LICENSE) · [English](README.md)

> **Hinweis:** Dies ist ein unabhängiges, inoffizielles Projekt. Es steht in keiner
> Verbindung zu Google LLC oder YouTube und wird von diesen weder unterstützt noch
> gesponsert. „YouTube“ und „YouTube Music“ sind Marken der Google LLC. Die App zeigt
> lediglich die normale YouTube-Music-Webseite (music.youtube.com) in einem eigenen
> Fenster an. Sie blockiert keine Werbung, lädt keine Musik herunter und umgeht keine
> kostenpflichtigen Funktionen.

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
- **Autostart:** optional beim Anmelden still im Tray starten.
- **Robust:** Absturz-Erholung, Offline-Seite mit automatischem Neuverbinden,
  ausfallsicher gespeicherte Einstellungen, Protokolldatei zur Fehlersuche.

## Installation

### Fertiges Paket

Das `.deb` von der Seite [Releases](../../releases) herunterladen und installieren:

```bash
sudo apt install ./ytmusic-desktop_1.8.5_amd64.deb
```

Für andere Distributionen gibt es zusätzlich ein `AppImage`.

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

Beim ersten Build entsteht `package-lock.json`. Diese Datei im Repository behalten: Spätere
Builds nutzen dann `npm ci` und installieren exakt dieselben, geprüften Versionen.

### Aktuell halten

Die installierte App aktualisiert sich nicht selbst. Electron erhält regelmäßig
Sicherheitsupdates – deshalb etwa einmal im Monat neu bauen (`./build-deb.sh` holt die
neueste Electron-Patch-Version) oder das neueste Release installieren.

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
- Ein Tag wie `v1.8.5` baut auf GitHub automatisch `.deb` und `AppImage` und hängt sie an
  ein Release. Der Tag muss zur Version in `package.json` passen.

## Sicherheit

Sicherheitsmodell und Meldeweg für Sicherheitslücken: siehe [SECURITY.md](SECURITY.md).

## Deinstallation

```bash
sudo apt remove ytmusic-desktop
rm -f ~/.config/autostart/ytmusic-desktop.desktop
rm -rf ~/.config/"YT Music Desktop"   # optional: Sitzung und Einstellungen löschen
```

## Lizenz

[MIT](LICENSE) © 2026 Maximilian Baumbach
