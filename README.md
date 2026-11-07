# YT Music Desktop

Lokaler Desktop-Client für YouTube Music (Electron), gebaut für Linux Mint.

Version 1.6.0 · © 2026 Maximilian Baumbach · MIT-Lizenz

## Installieren / Aktualisieren

App vorher über das Tray-Icon → **Beenden** schließen, dann:

```bash
cd ~/Downloads
unzip -o ytmusic-desktop.zip
cd ytmusic-desktop
bash install.sh
```

Das Skript installiert bei Bedarf Node.js, baut ein `.deb`-Paket, installiert es und
aktualisiert den Icon-Cache. Die App liegt danach im Startmenü unter **Multimedia**.
Anmeldung und Einstellungen bleiben bei Updates erhalten.

Ohne Installation ausprobieren: `npm install && npm start`

## Anmeldung

Google blockiert Anmeldungen in eingebetteten Browsern. Deshalb:

1. In **Firefox** auf music.youtube.com anmelden.
2. In der App **Konto → Anmeldung aus Firefox übernehmen** (Menü mit `Alt` einblenden,
   auch im Tray-Menü).

Kopiert werden nur die YouTube-/Google-Cookies, kein Passwort. Meldet Google die App
später ab, erscheint eine Benachrichtigung – ein Klick darauf führt durch die Neuanmeldung.

## Funktionen

- **Tray-Betrieb:** Die App lebt im Systembereich; Klick aufs Symbol blendet das Fenster
  ein/aus, Schließen und Minimieren schicken sie in den Tray. Optional zusätzlich in der
  Taskleiste (**Einstellungen**).
- **Mini-Player** (`Strg+M` oder Tray-Menü): kleines, immer obenliegendes Fenster mit
  Cover, Titel, Fortschrittsbalken (anklickbar) und Steuerung. Frei verschiebbar, die
  Position wird gemerkt. Klick aufs Cover öffnet das Hauptfenster.
- **Sleep-Timer** (Tray-Menü oder **Wiedergabe**): 15–90 Minuten oder „Ende des aktuellen
  Titels“. Die Musik wird sanft ausgeblendet und pausiert.
- **Benachrichtigung** mit Titel, Interpret und Cover bei jedem Songwechsel (nur wenn das
  Fenster im Hintergrund ist).
- **Pause bei Standby:** Beim Zuklappen/Ruhezustand pausiert die Musik.
- **Last.fm-Scrobbling** (siehe unten).
- **Autostart:** optional beim Anmelden still im Tray starten.
- Medientasten und Cinnamon-Soundapplet über MPRIS, Offline-Hinweis mit automatischem
  Neuladen, Fenstergröße/-position und Zoom werden gespeichert.

## Last.fm

1. Kostenloses API-Konto anlegen: <https://www.last.fm/api/account/create>
   (Anwendungsname z. B. „YT Music Desktop“, restliche Felder leer lassen).
2. In der App **Konto → Last.fm-Scrobbling einrichten …**, API-Key und Shared Secret
   eintragen, **Mit Last.fm verbinden**, im Browser erlauben, **Verbindung abschließen**.

Gescrobbelt wird nach den Last.fm-Regeln: Titel länger als 30 Sekunden, mindestens zur
Hälfte (höchstens 4 Minuten) gehört. Werbung wird ignoriert. Offline gehörte Titel werden
nachgereicht, solange die App läuft.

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

## Projektaufbau

```
src/
  main.js                 Einstiegspunkt
  login-preload.js        Firefox-Tarnung im Anmeldefenster
  lib/                    Logik, ein Modul pro Thema (Übersicht im Kopf von main.js)
  windows/mini/           Mini-Player-Oberfläche
  windows/lastfm/         Last.fm-Einstellungen
build/                    App-Icons
install.sh                Bauen + Installieren
```

Der Ordner ist ein Git-Repository. `git log` zeigt die Versionsgeschichte, mit
`git diff` siehst du eigene Änderungen. (Git ggf. installieren: `sudo apt install git`)

## Deinstallation

```bash
sudo apt remove ytmusic-desktop
rm -f ~/.config/autostart/ytmusic-desktop.desktop
rm -rf ~/.config/"YT Music Desktop"   # optional: Anmeldung & Einstellungen löschen
```
