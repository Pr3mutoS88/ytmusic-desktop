# YT Music Desktop

An unofficial desktop client for YouTube Music on Linux, built with Electron.

**Version 1.8.3** · © 2026 Maximilian Baumbach · [MIT License](LICENSE) · [Deutsch](README.de.md)

> **Disclaimer:** This is an independent, unofficial project. It is not affiliated with,
> endorsed by, or sponsored by Google LLC or YouTube. "YouTube" and "YouTube Music" are
> trademarks of Google LLC. The app simply displays the regular YouTube Music website
> (music.youtube.com) in its own window. It does not block ads, download music, or
> bypass any paid features.

The user interface is currently in German.

## Features

- **Tray app:** lives in the system tray. Clicking the tray icon shows or hides the
  window; closing or minimizing sends it back to the tray while music keeps playing.
- **Mini player** (`Ctrl+M`): a small always-on-top window with cover art, title,
  clickable progress bar and playback controls. Remembers its position.
- **Track notifications:** a short notification with title, artist and cover on every
  song change (only while the main window is in the background).
- **Sleep timer:** 15–90 minutes or "end of current track", with a gentle fade-out.
- **Pause on suspend:** music pauses when the computer goes to sleep.
- **Last.fm scrobbling:** follows Last.fm's rules, works offline (queued and sent later).
- **Media keys** and desktop sound applets via MPRIS.
- **Autostart:** optionally start hidden in the tray when you log in.
- **Robust:** crash recovery, offline page with automatic reconnect, crash-safe settings,
  log file for troubleshooting.

## Installation

### Ready-made package

Download the `.deb` from the [Releases](../../releases) page and install it:

```bash
sudo apt install ./ytmusic-desktop_1.8.3_amd64.deb
```

An `AppImage` is also provided for other distributions.

### Build it yourself

Requires Node.js 20 or newer.

```bash
git clone <repository-url> ytmusic-desktop
cd ytmusic-desktop
./build-deb.sh            # builds release/ytmusic-desktop_<version>_amd64.deb
# or
bash install.sh           # builds and installs in one step (Linux Mint / Ubuntu / Debian)
```

Try it without installing: `npm install && npm start`

## Signing in – and what the app does

Google blocks sign-ins inside embedded browsers ("This browser or app may not be
secure"). The app therefore offers a transparent workaround:

1. Sign in to music.youtube.com in **Firefox** as usual.
2. In the app choose **Konto → Anmeldung aus Firefox übernehmen**
   (press `Alt` to show the menu; also available in the tray menu).

What happens exactly:

- The app reads a **copy** of Firefox's `cookies.sqlite` from your own home directory.
- Only cookies for `youtube.com` and `google.*` are copied into the app's own browser
  session. Your password is never read or stored.
- **Nothing is sent anywhere.** Everything stays on your computer.
- The sign-in window identifies itself as Firefox to Google so that the regular sign-in
  page can be shown at all.

You can sign out at any time with **Konto → Abmelden**, which deletes the app's session.
If Google signs the app out later, a notification guides you through signing in again.

## Last.fm

1. Create a free API account: <https://www.last.fm/api/account/create>
   (any application name, other fields can stay empty).
2. In the app open **Konto → Last.fm-Scrobbling einrichten …**, enter API key and shared
   secret, click **Mit Last.fm verbinden**, allow access in the browser, then click
   **Verbindung abschließen**.

A track is scrobbled once it is longer than 30 seconds and has been played for at least
half its length (or 4 minutes). Ads are ignored. The shared secret and session key are
encrypted with the system keyring (GNOME Keyring / KWallet) when available.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+P` | Play / pause |
| `Ctrl+Shift+N` | Next track |
| `Ctrl+Shift+B` | Previous track |
| `Ctrl+M` | Toggle mini player |
| `Alt+←` / `Alt+→` | Back / forward |
| `Ctrl+H` | Home |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | Zoom |
| `Ctrl+Q` | Quit |

## Troubleshooting

- **Log file:** menu **Hilfe → Protokoll öffnen**
  (`~/.config/YT Music Desktop/logs/main.log`)
- **Settings folder:** `~/.config/YT Music Desktop/`
- **Icon not updated after an update:** `sudo gtk-update-icon-cache -f /usr/share/icons/hicolor`,
  then log out and back in.

## Development

```
src/
  main.js              entry point
  login-preload.js     sign-in window adjustments
  lib/                 one module per topic (overview at the top of main.js)
  windows/mini/        mini player UI
  windows/lastfm/      Last.fm settings UI
build/                 app icons
test/                  automated tests with a mocked Electron
.github/workflows/     CI tests and release builds
```

- `npm test` runs the test suite (no display or Electron download needed).
- `NODE_PATH=$(npm root -g) node test/media-session.browser.js` runs an additional test in a
  real Chromium (requires Playwright).
- Pushing a tag like `v1.8.3` builds the `.deb` and `AppImage` on GitHub and attaches them
  to a release. The tag must match the version in `package.json`.

## Uninstall

```bash
sudo apt remove ytmusic-desktop
rm -f ~/.config/autostart/ytmusic-desktop.desktop
rm -rf ~/.config/"YT Music Desktop"   # optional: remove session and settings
```

## License

[MIT](LICENSE) © 2026 Maximilian Baumbach
