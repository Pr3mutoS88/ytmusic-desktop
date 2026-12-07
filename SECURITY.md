# Security Policy / Sicherheitsrichtlinie

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Use GitHub's private
reporting instead: **Security → Report a vulnerability** in this repository.
You will get a reply as soon as possible; please allow some time for a fix before
publishing details.

## Supported versions

Only the latest release receives fixes. Because the app bundles Electron (a full
browser engine), please always use the newest version.

## Security model in short

- All windows run sandboxed with context isolation; web pages have no Node.js access.
- Navigation is restricted to YouTube/Google; other links open in your default browser.
- The page may only use fullscreen and clipboard writes; camera, microphone, devices
  and notifications are denied.
- The Firefox sign-in import only reads a local copy of Firefox's cookie database and
  copies YouTube/Google cookies into the app. Nothing is sent anywhere.
- Last.fm secrets are encrypted with the system keyring when available.
- Updates via the package repository are signed (ed25519). `setup.sh` only installs the key
  whose fingerprint is embedded in it, and apt rejects unsigned or altered packages.
- Never start the app with `--no-sandbox`.

---

## Sicherheitslücke melden

Bitte **kein** öffentliches Issue für Sicherheitsprobleme anlegen, sondern die private
Meldefunktion von GitHub nutzen: **Security → Report a vulnerability** in diesem
Repository. Bitte vor einer Veröffentlichung von Details etwas Zeit für einen Fix lassen.

## Unterstützte Versionen

Nur die jeweils neueste Version erhält Korrekturen. Da die App Electron (eine komplette
Browser-Engine) enthält, bitte immer die aktuelle Version verwenden.

## Sicherheitsmodell in Kürze

- Alle Fenster laufen in der Sandbox mit Kontextisolierung; Webseiten haben keinen
  Zugriff auf Node.js.
- Navigation nur zu YouTube/Google; andere Links öffnen im Standardbrowser.
- Die Seite darf nur Vollbild und Schreiben in die Zwischenablage; Kamera, Mikrofon,
  Geräte und Benachrichtigungen werden abgelehnt.
- Der Firefox-Import liest nur eine lokale Kopie der Firefox-Cookie-Datenbank und
  übernimmt YouTube-/Google-Cookies in die App. Es wird nichts verschickt.
- Last.fm-Geheimnisse werden – sofern verfügbar – über den System-Schlüsselbund
  verschlüsselt.
- Updates über die Paketquelle sind signiert (ed25519). `setup.sh` installiert nur den
  Schlüssel mit dem darin hinterlegten Fingerprint, und apt weist unsignierte oder
  veränderte Pakete zurück.
- Die App niemals mit `--no-sandbox` starten.
