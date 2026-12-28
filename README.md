# YT Music Desktop

An unofficial desktop client for YouTube Music on Linux, built with Electron.

**Version 1.9.2** · Copyright © 2026 Maximilian Baumbach · [Deutsch](README.de.md)

**[Product page & installation](https://pr3mutos88.github.io/ytmusic-desktop/)**

![Main window of YT Music Desktop showing the YouTube Music home page](docs/screenshots/hauptfenster.png)

> **Disclaimer:** This is an independent, unofficial project. It is not affiliated with,
> endorsed by, or sponsored by Google LLC or YouTube. "YouTube" and "YouTube Music" are
> trademarks of Google LLC. The app simply displays the regular YouTube Music website
> (music.youtube.com) in its own window. It does not block ads, download music, or
> bypass any paid features.

The user interface is currently in German. Album art in the screenshots is pixelated.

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
- **Audio only:** music videos play as sound only with the cover shown; the video is not
  decoded and only the smallest quality is fetched. On by default, switch under **Settings**.
- **Autostart:** optionally start hidden in the tray when you log in.
- **English and German:** follows the system language; switch any time under
  **Settings → Sprache / Language**. (YouTube Music itself uses your Google account's language.)
- **Robust:** crash recovery, offline page with automatic reconnect, crash-safe settings,
  log file for troubleshooting.

| Mini player | Last.fm scrobbling |
|---|---|
| ![Mini player with cover, title, controls and progress bar (sample track)](docs/screenshots/mini-player.png) | ![Last.fm settings: connected, scrobbling enabled (sample user)](docs/screenshots/lastfm.png) |

## Installation

### Recommended: package repository with automatic updates

Set up once per computer (Linux Mint / Ubuntu / Debian):

```bash
wget -qO /tmp/ytmusic-setup.sh https://pr3mutos88.github.io/ytmusic-desktop/setup.sh
less /tmp/ytmusic-setup.sh      # optional: review the script
sudo bash /tmp/ytmusic-setup.sh
```

The script verifies the signing key by its fingerprint, adds the repository and installs the
app. A version installed earlier from a `.deb` is taken over; sign-in and settings are kept.

From then on, new versions arrive like any other program through the **Update Manager** or
`sudo apt upgrade`. Fully hands-off on Linux Mint:

```bash
sudo mintupdate-automation upgrade enable
```

### Single package

Download the `.deb` from the [Releases](../../releases) page and install it:

```bash
sudo apt install ./ytmusic-desktop_<version>_amd64.deb
```

Installed this way there are **no** automatic updates. An `AppImage` is also provided for
other distributions.

> **AppImage on Ubuntu 24.04 / Linux Mint 22:** AppImages often fail to start there
> because of an AppArmor restriction. **Do not** use `--no-sandbox` as a workaround –
> it disables the most important security layer. Use the `.deb` instead.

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

Builds use `npm ci` exactly as pinned in `package-lock.json`, so newer Electron releases do
**not** reach a local build by themselves – run `npm update` and commit the changed lock file.

### How updates are made

Electron ships security fixes regularly. The repository keeps the app up to date by itself:

1. **Dependabot** checks daily for new Electron releases within the same major version.
2. The **Dependabot-Updates übernehmen** workflow runs the tests and merges the update.
3. The **Release** workflow builds a new version at night, creates a GitHub release and
   updates the signed package repository on GitHub Pages.
4. Every computer set up with the repository receives the update through the Update Manager.

New Electron *major* versions arrive as a separate pull request and are reviewed by hand.
Setting up and running the pipeline: [RELEASING.md](RELEASING.md).

## Signing in – and what the app does

Google blocks sign-ins inside embedded browsers ("This browser or app may not be
secure"). The app therefore offers a transparent workaround:

1. Sign in to music.youtube.com in **Firefox** as usual.
2. In the app choose **Account → Import sign-in from Firefox**
   (press `Alt` to show the menu; also available in the tray menu).

What happens exactly:

- The app reads a **copy** of Firefox's `cookies.sqlite` from your own home directory.
- Only cookies for `youtube.com` and `google.*` are copied into the app's own browser
  session. Your password is never read or stored.
- **Nothing is sent anywhere.** Everything stays on your computer.
- The sign-in window identifies itself as Firefox to Google so that the regular sign-in
  page can be shown at all.

Please be aware: to make sign-in work, the app needs your full Google session cookies, not
only YouTube ones. Anyone with access to your user account could use them – exactly as with
Firefox, which stores the same cookies. The app's copy is encrypted via the system keyring.

You can sign out at any time with **Account → Sign out**, which deletes the app's session.
If Google signs the app out later, a notification guides you through signing in again.

## Last.fm

1. Create a free API account: <https://www.last.fm/api/account/create>
   (any application name, other fields can stay empty).
2. In the app open **Account → Set up Last.fm scrobbling …**, enter API key and shared
   secret, click **Connect to Last.fm**, allow access in the browser, then click
   **Finish connecting**.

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

- **Log file:** menu **Help → Open log**
  (`~/.config/YT Music Desktop/logs/main.log`)
- **Settings folder:** `~/.config/YT Music Desktop/`
- **Music stalls or keeps buffering on an older computer:** keep **Settings → Audio only**
  switched on (default). If you want videos, under **Settings → Performance**
  turn **Mode for older computers** to *Always on* (it switches on by itself on processors
  without AVX2, roughly before 2013, or with two cores). Videos then come as H.264 up to 720p,
  which old processors can decode. If that does not help, untick **Hardware acceleration**
  and restart the app. The log shows the detected processor and graphics card.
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
- Releases are created automatically (see “How updates are made”). For new features, raise the
  version in `package.json` by hand – the next release picks it up. To publish right away:
  Actions → Release → “Run workflow”.
- `scripts/build-apt-repo.sh` builds the signed package repository, `scripts/release-plan.sh`
  determines the next version number.

## Security

See [SECURITY.md](SECURITY.md) for the security model and how to report vulnerabilities.

## Uninstall

```bash
sudo apt remove ytmusic-desktop
sudo rm -f /etc/apt/sources.list.d/ytmusic-desktop.sources /etc/apt/keyrings/ytmusic-desktop.asc
rm -f ~/.config/autostart/ytmusic-desktop.desktop
rm -rf ~/.config/"YT Music Desktop"   # optional: remove session and settings
```

---

© 2026 Maximilian Baumbach · Alle Rechte vorbehalten.

Eigentümer und Ersteller von Programm, Skripten und Produktseite ist Maximilian Baumbach. Der Quellcode ist zur Ansicht veröffentlicht; es wird keine Lizenz erteilt. Vervielfältigung, Weitergabe oder Veränderung – auch auszugsweise – nur mit schriftlicher Zustimmung des Eigentümers.

Für enthaltene Bausteine Dritter gelten deren eigene Lizenzen, siehe [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
