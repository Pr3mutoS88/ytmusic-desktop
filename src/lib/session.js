'use strict';

// Browser-Sitzung: User-Agent, Client-Hints, Berechtigungen

const { session } = require('electron');
const ctx = require('./context');
const log = require('./log');
const { PARTITION, CHROME_UA, SEC_CH_UA, FIREFOX_UA } = require('./constants');
const { isInternal, hostOf } = require('./util');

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
  //
  // Zwei Wege müssen geregelt werden (Electron-Sicherheitsempfehlung):
  //  - Anfragen  (Seite fragt nach einer Berechtigung)   → RequestHandler
  //  - Abfragen  (Seite prüft, ob sie eine Berechtigung hat) → CheckHandler
  // Zusätzlich nur Seiten von YouTube/Google, nie fremde eingebettete Inhalte.
  const allowed = new Set(['fullscreen', 'clipboard-sanitized-write']);
  const trustedOrigin = (url) => isInternal(url || '');

  ses.setPermissionRequestHandler((wc, permission, cb, details) => {
    const origin = (details && (details.requestingUrl || details.securityOrigin)) || (wc && wc.getURL());
    const ok = allowed.has(permission) && trustedOrigin(origin);
    if (!ok) log.info(`Berechtigung abgelehnt: ${permission} (${hostOf(origin)})`);
    cb(ok);
  });

  ses.setPermissionCheckHandler((wc, permission, requestingOrigin) =>
    allowed.has(permission) && trustedOrigin(requestingOrigin));

  // USB-, HID- und serielle Geräte: niemals (Geräte-Auswahl-Dialoge bricht
  // Electron ohne eigenen Handler ohnehin ab)
  ses.setDevicePermissionHandler(() => false);

  return ses;
}

module.exports = { getSession, configureSession };
