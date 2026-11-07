'use strict';

// Abmelde-Warnung: Meldet Google die App ab (Anmelde-Cookies gelöscht oder
// abgelaufen), erscheint eine Benachrichtigung mit dem Weg zur Neuanmeldung.

const ctx = require('./context');
const settings = require('./settings');
const { getSession } = require('./session');
const { LOGIN_COOKIES } = require('./constants');
const { notify } = require('./notifications');

// Ursachen, bei denen ein Cookie wirklich verschwindet. Erneuerungen durch Google
// ("overwrite", seit Electron 41 auch "inserted-…-overwrite") gehören nicht dazu.
// Ob tatsächlich abgemeldet wurde, prüft check() danach ohnehin noch einmal.
const LOGOUT_CAUSES = new Set(['explicit', 'expired', 'evicted', 'expired-overwrite']);
let checkTimer = null;
let warned = false;

async function isLoggedIn() {
  const ses = getSession();
  const cookies = await ses.cookies.get({ domain: 'youtube.com' });
  return cookies.some((c) => LOGIN_COOKIES.includes(c.name));
}

async function check() {
  if (ctx.loggingOut) return;
  let loggedIn;
  try { loggedIn = await isLoggedIn(); } catch { return; }

  if (loggedIn) {
    warned = false;
    if (!settings.get('wasLoggedIn')) settings.set('wasLoggedIn', true);
    return;
  }
  if (!settings.get('wasLoggedIn') || warned) return;

  warned = true;
  const { offerFirefoxImport } = require('./firefox-import');
  notify({
    title: 'Von YouTube abgemeldet',
    body: 'Klicke hier, um die Anmeldung aus Firefox neu zu übernehmen.',
    urgency: 'normal',
    duration: 15000,
    onClick: () => {
      require('./window').showWindow();
      offerFirefoxImport('logged-out');
    }
  });
}

// Mehrere Cookie-Änderungen kurz hintereinander zusammenfassen
function scheduleCheck(delay = 5000) {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(check, delay);
}

function init() {
  getSession().cookies.on('changed', (event, cookie, cause, removed) => {
    if (!removed || !LOGIN_COOKIES.includes(cookie.name)) return;
    if (!LOGOUT_CAUSES.has(cause)) return; // "overwrite" = normales Erneuern durch Google
    scheduleCheck();
  });
  // Beim Start prüfen, sobald die Seite geladen hat
  scheduleCheck(15000);
}

module.exports = { init, isLoggedIn };
