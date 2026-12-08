'use strict';

// Gemeinsame Konstanten – Copyright © 2026 Maximilian Baumbach (MIT-Lizenz, siehe LICENSE)

const path = require('path');

const HOME_URL = 'https://music.youtube.com/';

// Offizielle Google-Anmeldeseite, leitet danach zurück zu YouTube Music
const LOGIN_URL =
  'https://accounts.google.com/ServiceLogin?service=youtube&passive=true&continue=' +
  encodeURIComponent(
    'https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=' +
      encodeURIComponent(HOME_URL)
  );

// Persistente Sitzung: Login bleibt nach Neustart erhalten
const PARTITION = 'persist:ytmusic';

// Domains, die innerhalb der App geöffnet werden (Musik + Google-Login)
const INTERNAL_HOSTS = [
  /(^|\.)youtube\.com$/,
  /(^|\.)youtu\.be$/,
  /(^|\.)google\.[a-z.]+$/,
  /(^|\.)googleusercontent\.com$/,
  /(^|\.)gstatic\.com$/,
  /(^|\.)ytimg\.com$/,
  /(^|\.)ggpht\.com$/
];

// Seiten mit eigenem dunklen Design – alle anderen bekommen einen hellen Hintergrund
const DARK_NATIVE_HOSTS = new Set(['music.youtube.com', 'www.youtube.com', 'youtube.com']);

// Cookies, an denen eine YouTube-/Google-Anmeldung erkennbar ist
const LOGIN_COOKIES = ['SAPISID', '__Secure-3PAPISID', '__Secure-1PSID', '__Secure-3PSID'];

const COPYRIGHT = 'Copyright © 2026 Maximilian Baumbach';

// Lizenztext (wird mit ausgeliefert und im Über-Dialog angezeigt)
const LICENSE_PATH = path.join(__dirname, '..', '..', 'LICENSE');

// ---------------------------------------------------------------------------
// User-Agents
//
// Player: regulärer Chrome derselben Engine-Version (ohne "Electron").
// Anmeldefenster: Firefox-Kennung ohne Chrome-Client-Hints.
// ---------------------------------------------------------------------------
const chromeMajor = process.versions.chrome.split('.')[0];
const platformUA =
  process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10_15_7'
  : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64'
  : 'X11; Linux x86_64';
const CHROME_UA =
  `Mozilla/5.0 (${platformUA}) AppleWebKit/537.36 (KHTML, like Gecko) ` +
  `Chrome/${chromeMajor}.0.0.0 Safari/537.36`;
const SEC_CH_UA =
  `"Chromium";v="${chromeMajor}", "Google Chrome";v="${chromeMajor}", "Not?A_Brand";v="99"`;

// Firefox erscheint alle 4 Wochen in einer neuen Hauptversion. Statt einer fest
// eingetragenen (und mit der Zeit verdächtig alten) Nummer wird die aktuelle
// aus dem Datum berechnet. Bezugspunkt: Firefox 132 am 29.10.2024.
function currentFirefoxVersion(now = Date.now()) {
  const base = Date.UTC(2024, 9, 29);
  const cycles = Math.floor((now - base) / (28 * 24 * 3600 * 1000));
  return `${Math.max(132, 132 + cycles)}.0`;
}
const FIREFOX_VERSION = currentFirefoxVersion();
const firefoxPlatform =
  process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10.15'
  : process.platform === 'win32' ? 'Windows NT 10.0; Win64; x64'
  : 'X11; Linux x86_64';
const FIREFOX_UA =
  `Mozilla/5.0 (${firefoxPlatform}; rv:${FIREFOX_VERSION}) Gecko/20100101 Firefox/${FIREFOX_VERSION}`;

const ICON_PATH = path.join(__dirname, '..', '..', 'build', 'icon.png');

module.exports = {
  HOME_URL, LOGIN_URL, PARTITION, INTERNAL_HOSTS, DARK_NATIVE_HOSTS, LOGIN_COOKIES,
  COPYRIGHT, LICENSE_PATH, CHROME_UA, SEC_CH_UA, FIREFOX_UA, ICON_PATH, currentFirefoxVersion
};
