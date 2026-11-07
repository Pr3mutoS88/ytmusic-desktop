'use strict';

// Anmeldung aus Firefox übernehmen
//
// Google blockiert Logins in eingebetteten Browsern. Firefox speichert seine
// Cookies unverschlüsselt in cookies.sqlite – die YouTube-/Google-Sitzung wird
// von dort in die App kopiert. Gelesen wird eine Kopie der Datenbank per
// python3 (auf Linux Mint immer vorhanden), Firefox kann dabei offen bleiben.

const { dialog } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const ctx = require('./context');
const settings = require('./settings');
const { getSession } = require('./session');
const { LOGIN_COOKIES } = require('./constants');
const log = require('./log');

const COOKIE_READER = `
import sqlite3, shutil, tempfile, os, sys, json, re
src = sys.argv[1]
tmp = tempfile.mkdtemp()
try:
    dst = os.path.join(tmp, 'c.sqlite')
    for ext in ('', '-wal', '-shm'):
        if os.path.exists(src + ext):
            shutil.copy2(src + ext, dst + ext)
    con = sqlite3.connect(dst)
    rows = con.execute('SELECT name, value, host, path, expiry, isSecure, isHttpOnly, sameSite, originAttributes FROM moz_cookies').fetchall()
    con.close()
    pat = re.compile(r'(^|\\.)(youtube\\.com|google\\.[a-z.]+)$')
    out = [dict(name=r[0], value=r[1], host=r[2], path=r[3], expiry=r[4], secure=r[5], httpOnly=r[6], sameSite=r[7])
           for r in rows if pat.search(r[2].lstrip('.')) and not r[8]]
    print(json.dumps(out))
finally:
    shutil.rmtree(tmp, ignore_errors=True)
`;

function findFirefoxCookieDbs() {
  const home = os.homedir();
  const xdgConfig = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
  const roots = [
    path.join(home, '.mozilla', 'firefox'),
    path.join(xdgConfig, 'mozilla', 'firefox'), // neuere Firefox-Versionen (XDG-Pfad)
    path.join(home, 'snap', 'firefox', 'common', '.mozilla', 'firefox'),
    path.join(home, '.var', 'app', 'org.mozilla.firefox', '.mozilla', 'firefox'),
    path.join(home, '.librewolf')
  ];
  const found = [];
  for (const root of roots) {
    let entries = [];
    try { entries = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const db = path.join(root, e.name, 'cookies.sqlite');
      try {
        let mtime = fs.statSync(db).mtimeMs;
        try { mtime = Math.max(mtime, fs.statSync(db + '-wal').mtimeMs); } catch { /* kein WAL */ }
        found.push({ db, profile: e.name, mtime });
      } catch { /* kein Cookie-Speicher */ }
    }
  }
  return found.sort((a, b) => b.mtime - a.mtime);
}

function readFirefoxCookies(db) {
  return new Promise((resolve, reject) => {
    execFile('python3', ['-I', '-c', COOKIE_READER, db], { maxBuffer: 32 * 1024 * 1024, timeout: 20000 },
      (err, stdout, stderr) => {
        if (err) {
          log.error('Firefox-Import fehlgeschlagen', err.message, stderr);
          if (err.code === 'ENOENT') {
            return reject(new Error('Python 3 ist nicht installiert. Bitte im Terminal ausführen:\n\nsudo apt install python3'));
          }
          if (err.killed) return reject(new Error('Das Auslesen von Firefox hat zu lange gedauert. Bitte erneut versuchen.'));
          return reject(new Error('Die Firefox-Cookies konnten nicht gelesen werden. Details stehen im Protokoll (Hilfe → Protokoll öffnen).'));
        }
        try { resolve(JSON.parse(stdout)); } catch (e) { reject(new Error('Unerwartete Antwort beim Lesen der Firefox-Cookies.')); }
      });
  });
}

const SAME_SITE = { 0: 'no_restriction', 1: 'lax', 2: 'strict' };

function parent() {
  return ctx.mainWindow && !ctx.mainWindow.isDestroyed() ? ctx.mainWindow : undefined;
}

let importing = false;

async function importFromFirefox() {
  if (importing) return false; // Doppelklick im Menü
  importing = true;
  try {
    return await doImport();
  } finally {
    importing = false;
  }
}

async function doImport() {
  const { showWindow, goHome } = require('./window');

  const dbs = findFirefoxCookieDbs();
  if (!dbs.length) {
    dialog.showMessageBox(parent(), {
      type: 'warning',
      title: 'Firefox nicht gefunden',
      message: 'Es wurde kein Firefox-Profil gefunden.',
      detail: 'Öffne Firefox, melde dich auf music.youtube.com an und versuche es dann erneut.'
    });
    return false;
  }

  let cookies = [];
  let used = null;
  try {
    for (const entry of dbs) {
      const list = await readFirefoxCookies(entry.db);
      if (list.some((c) => LOGIN_COOKIES.includes(c.name))) { cookies = list; used = entry; break; }
    }
  } catch (err) {
    dialog.showErrorBox('Import fehlgeschlagen', String(err.message || err));
    return false;
  }

  if (!used) {
    dialog.showMessageBox(parent(), {
      type: 'warning',
      title: 'Keine Anmeldung gefunden',
      message: 'In Firefox ist niemand bei YouTube angemeldet.',
      detail: 'Öffne in Firefox music.youtube.com, melde dich an und wähle danach hier erneut „Anmeldung aus Firefox übernehmen“.'
    });
    return false;
  }

  const ses = getSession();
  const now = Date.now() / 1000;
  let ok = 0;
  let failed = 0;
  for (const c of cookies) {
    let exp = Number(c.expiry) || 0;
    if (exp > 1e11) exp = exp / 1000; // neuere Firefox-Versionen speichern Millisekunden
    if (exp && exp < now) continue;

    const host = c.host.replace(/^\./, '');
    const cookiePath = c.path || '/';
    let sameSite = SAME_SITE[c.sameSite] || 'unspecified';
    if (sameSite === 'no_restriction' && !c.secure) sameSite = 'lax';

    const details = {
      url: `https://${host}${cookiePath}`,
      name: c.name,
      value: c.value,
      path: cookiePath,
      secure: !!c.secure,
      httpOnly: !!c.httpOnly,
      sameSite
    };
    if (c.host.startsWith('.') && !c.name.startsWith('__Host-')) details.domain = c.host;
    if (exp) details.expirationDate = exp;

    try { await ses.cookies.set(details); ok++; } catch { failed++; }
  }
  log.info(`Firefox-Import: ${ok} Cookies übernommen, ${failed} übersprungen (Profil ${used.profile})`);
  await ses.cookies.flushStore();
  settings.set('wasLoggedIn', true);

  if (ctx.loginWindow && !ctx.loginWindow.isDestroyed()) ctx.loginWindow.destroy();
  showWindow();
  goHome();

  dialog.showMessageBox(parent(), {
    type: 'info',
    title: 'Anmeldung übernommen',
    message: 'Deine YouTube-Anmeldung wurde aus Firefox übernommen.',
    detail: `${ok} Cookies aus dem Profil „${used.profile}“ importiert. Du kannst Firefox weiter normal nutzen.`
  });
  return true;
}

function openFirefox() {
  execFile('firefox', ['https://music.youtube.com/'], () => {});
}

// Wird Google im Anmeldefenster blockiert, direkt den Firefox-Weg anbieten
async function offerFirefoxImport(reason) {
  const { response } = await dialog.showMessageBox(parent(), {
    type: 'question',
    title: reason === 'logged-out' ? 'Von YouTube abgemeldet' : 'Google blockiert die Anmeldung',
    message: reason === 'logged-out'
      ? 'Du wurdest in der App von YouTube abgemeldet.'
      : 'Google lässt die Anmeldung in dieser App nicht zu.',
    detail:
      'So meldest du dich (wieder) an:\n\n' +
      '1. Öffne Firefox und melde dich auf music.youtube.com an.\n' +
      '2. Klicke dann hier auf „Aus Firefox übernehmen“.\n\n' +
      'Die App kopiert deine Sitzung aus Firefox – dein Passwort wird dabei nicht verwendet.',
    buttons: ['Aus Firefox übernehmen', 'Firefox öffnen', 'Abbrechen'],
    defaultId: 0,
    cancelId: 2
  });
  if (response === 0) importFromFirefox();
  if (response === 1) openFirefox();
}

module.exports = { importFromFirefox, offerFirefoxImport, openFirefox };
