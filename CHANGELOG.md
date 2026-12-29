# Changelog

## 1.9.8 – 2026-12-29

- The AppImage is discontinued; the app is available as `.deb`, best through the package repository.
- Uniform copyright notice: the published program may be used for private purposes.

## 1.9.6 – 2026-12-26

- **Signing key rotation without re-setup.** The app package now carries the public keys of
  the package repository and refreshes `/etc/apt/keyrings/ytmusic-desktop.asc` on install
  (only on computers set up with `setup.sh`). During a rotation the repository is signed with
  the old and the new key. Helper scripts: `scripts/new-signing-key.sh`,
  `scripts/finish-key-rotation.sh`; see RELEASING.md.
- Releases stop if the signing keys and the shipped keyring do not match.
- Versions 1.9.3–1.9.5: Electron security updates.

## 1.9.2 – 2026-12-09

- **Audio only (on by default):** music videos play as sound only, with the cover image in
  place of the video. The video stream is requested in the smallest quality (144p) and
  discarded instead of decoded, which removes almost all of the processor and graphics load –
  the main fix for older computers. Switch off under **Settings → Audio only (no videos)**.
  The song/video switch is hidden while it is on.
- **Better playback on older computers.** New **Settings → Performance** menu:
  - *Mode for older computers* (automatic, always on, off; only matters with audio only off): videos are requested as H.264 up to
    720p / 30 fps instead of AV1 or VP9 in Full HD, which older processors cannot decode in real
    time (playback buffered and stalled). Audio is unchanged. Switches on automatically on
    processors without AVX2 or with at most two cores.
  - *Hardware acceleration* can be turned off (takes effect after a restart). After repeated
    graphics crashes the app turns it off by itself and offers a restart.
- The log now records processor, graphics card and the chosen performance settings.

## 1.9.1 – 2026-12-08

- **No longer published under the MIT License.** From this version on: Copyright © 2026
  Maximilian Baumbach, without a license (LICENSE file removed). Versions up to and including
  1.9.0 remain available under the MIT License.
- Copyright notice worded the same everywhere: “Copyright © 2026 Maximilian Baumbach”
  (app About dialog, READMEs, product page).

## 1.9.0 – 2026-12-08

- **English and German interface:** menus, tray, dialogs, notifications, mini player,
  Last.fm settings and the offline/crash pages are available in both languages. The app
  follows the system language (German systems → German, all others → English) and can be
  switched any time under **Settings → Sprache / Language**; open windows update right away.
- Edit menu items (undo, cut, copy, …) are now labelled in the chosen language.
- Desktop entry with English default text and German translation.
- Last.fm settings window is taller, so all three steps fit without scrolling.
- Product page on GitHub Pages and screenshots in the READMEs.

## 1.8.6 – 2026-12-07

- **Security:** Electron 45.2.3 → 45.6.1. Includes the fix for CVE-2026-125350, an actively
  exploited use-after-free in Chromium's libxslt (fixed in 45.3.0), plus all later Chromium,
  V8 and FFmpeg security backports.
- **Automatic updates:** signed apt repository on GitHub Pages. Computers set up once with
  `setup.sh` receive new versions through the Update Manager / `apt upgrade`.
- Fully automated release pipeline: Dependabot checks daily for Electron updates within the
  same major version, a workflow merges them after green tests, and a nightly workflow
  builds, tags, releases and updates the apt repository. Major versions stay manual.
- `setup.sh` verifies the signing key by fingerprint and aborts if the repository cannot be
  loaded instead of reporting success.
- Security gate: vulnerabilities in the shipped app block every release; findings in build
  tools (electron-builder dependencies) are reported as warnings.
- New: `RELEASING.md` (one-time setup and operation), `scripts/build-apt-repo.sh`,
  `scripts/release-plan.sh`, `scripts/setup-apt-template.sh`.
- Docs: corrected the earlier claim that `build-deb.sh` picks up new Electron versions by
  itself – with the lock file, updates need `npm update` (now automated).

## 1.8.5 – 2026-11-08

Security hardening:

- `package-lock.json` added (283 packages, all from registry.npmjs.org with integrity
  hashes; Electron 45.2.3, electron-builder 26.18.0) – builds are now reproducible.
- Build scripts retry the package build up to 3 times on temporary GitHub download
  errors (e.g. HTTP 504).

- Permission *checks* are now restricted as well (previously only requests), and only
  YouTube/Google origins get the two allowed permissions; USB/HID/serial devices denied.
- Builds use `npm ci` with `package-lock.json` when present (pinned dependency versions);
  releases require the lock file and run `npm audit`.
- GitHub Actions pinned to verified commit SHAs, `persist-credentials: false`; releases are
  created with GitHub's own `gh` CLI (no third-party release action).
- Dependabot for npm and GitHub Actions.
- `install.sh` downloads the NodeSource setup script completely before running it, shows
  its checksum and asks for explicit consent (default: no).
- `SECURITY.md`; README notes on updates, the Google session and AppImage `--no-sandbox`.

## 1.8.4 – 2026-11-08

- Play/pause also uses YouTube Music's media session actions ("play"/"pause"),
  chosen by the video state; button and direct video control remain as fallbacks.
- Sleep timer and pause-on-suspend now pause reliably: media session first, then
  the video is paused directly if it is still playing.
- The once-per-second status query no longer runs as a "user gesture", so it can't
  grant the page privileges reserved for real clicks.
- After repeated crashes the app shows a page without automatic reload (the old one
  kept reloading every 15 seconds).
- Least privilege: microphone/camera and web notification permissions are no longer
  granted to the page; denied requests are logged.
- Mini player and Last.fm windows can no longer navigate away or open pop-ups.
- Without a tray icon (some desktops) the window stays in the taskbar so it can't get lost.

## 1.8.3 – 2026-11-08

- Fixed: "next" and "previous" now use YouTube Music's own media session actions
  (the same ones media keys and MPRIS use) instead of clicking interface buttons.
  Button clicks remain as a fallback and now target the inner `<button>`.
- Fixed: the mini player appeared as a separate program in docks (Plank) and its
  icon stayed after closing. It is now a utility window, `skipTaskbar` is applied
  after showing (ignored at creation on Linux), and closing destroys it completely.
- Player actions are written to the log (`Player: next → mediasession`).

## 1.8.2 – 2026-11-08

- Fixed: the mini player's close button did not react on Linux. It was positioned
  absolutely over the window's drag area; it now sits in the normal layout.
- Mini player keyboard control: `Esc` closes, `Space` play/pause, `←`/`→` previous/next.

## 1.8.1 – 2026-11-08

- Fixed: "next" and "previous" (mini player, tray, menu, shortcuts) could click a carousel
  arrow on the page instead of the player bar button. Buttons are now looked up strictly
  in the player bar, skipping hidden or disabled ones, with a media-key fallback.

## 1.8.0 – 2026-11-07

- Updated to Electron 45 (Electron 39 is end-of-life and no longer receives security fixes)
- Secrets now use the asynchronous `safeStorage` API; plain-text secrets from older
  versions are encrypted automatically
- Sign-in window reports a current Firefox version instead of a fixed, aging one
- Firefox import also finds profiles in the new XDG location (`~/.config/mozilla/firefox`)
- `.deb` now depends on `python3` (needed for the Firefox import)
- Linux-only build targets; `build-deb.sh` builds a release package with checksum
- GitHub Actions: tests on every push, `.deb` + AppImage on every version tag
- README in English and German, with disclaimer and a transparent description of the sign-in

## 1.7.0

- Crash-safe settings with automatic backup; log file; crash and hang recovery
- Last.fm: scrobble at threshold, persistent offline queue, encrypted secrets
- Automated tests (`npm test`)

## 1.6.x

- Mini player, sleep timer, pause on suspend, sign-out warning, Last.fm scrobbling
- Code split into modules; tray-only mode; single dock icon

## 1.0 – 1.5

- Electron client with sign-in via Firefox, tray, track notifications, autostart,
  zoom memory, offline page, about dialog
