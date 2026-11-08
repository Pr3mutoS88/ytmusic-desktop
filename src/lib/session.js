'use strict';

// Browser-Sitzung: User-Agent, Client-Hints, Berechtigungen

const { session } = require('electron');
const ctx = require('./context');
const log = require('./log');
const { PARTITION, CHROME_UA, SEC_CH_UA, FIREFOX_UA } = require('./constants');

function getSession() {
  return session.fromPartition(PARTITION);
}

function configureSession() {
  const ses = getSession();
  ses.setUserAgent(CHROME_UA);

  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = details.requestHeaders;
    const lw = ctx.loginWindow;
    const fromLogin = lw && !lw.isDestroyed() && details.webContentsId === lw.webContents.id;

    if (fromLogin) {
      // Firefox sendet keine Client-Hints
      for (const key of Object.keys(headers)) {
        if (key.toLowerCase().startsWith('sec-ch-')) delete headers[key];
      }
      headers['User-Agent'] = FIREFOX_UA;
    } else {
      for (const key of Object.keys(headers)) {
        if (key.toLowerCase() === 'sec-ch-ua') {
          delete headers[key];
          headers['sec-ch-ua'] = SEC_CH_UA;
        }
      }
    }
    callback({ requestHeaders: headers });
  });

  // Nur was die Wiedergabe braucht. Kein Mikrofon/Kamera ("media"): Musik
  // abspielen braucht keine Aufnahme-Rechte.
  const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
  ses.setPermissionRequestHandler((wc, permission, cb) => {
    const ok = allowed.has(permission);
    if (!ok) log.info(`Berechtigung abgelehnt: ${permission}`);
    cb(ok);
  });

  return ses;
}

module.exports = { getSession, configureSession };
