'use strict';
// Sprache der Oberfläche (Deutsch/Englisch) – ausführen mit: npm test
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' });
Object.defineProperty(process.versions, 'electron', { value: '39.0.0' });
const path = require('path'), fs = require('fs'), assert = require('assert');
const Module = require('module'); const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) { return r === 'electron' ? path.join(__dirname, 'electron-mock.js') : orig.call(this, r, ...a); };
const SRC = path.join(__dirname, '..', 'src');
const flush = (ms = 150) => new Promise(r => setTimeout(r, ms));

// Englisches System simulieren
delete process.env.LC_ALL; delete process.env.LC_MESSAGES;
process.env.LANG = 'en_US.UTF-8';

const i18n = require(SRC + '/lib/i18n');
const { STRINGS } = i18n;

// 1) Beide Sprachen haben dieselben Schlüssel und Platzhalter
const placeholders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
assert.deepStrictEqual(Object.keys(STRINGS.de).sort(), Object.keys(STRINGS.en).sort(), 'gleiche Schlüssel');
for (const k of Object.keys(STRINGS.de)) {
  assert.strictEqual(placeholders(STRINGS.de[k]), placeholders(STRINGS.en[k]), `Platzhalter in ${k}`);
  assert(STRINGS.en[k].trim(), `englischer Text für ${k}`);
}
console.log('1 Deutsch und Englisch vollständig, Platzhalter passen: ok');

// 2) Alle in den Fenstern verwendeten Schlüssel existieren
for (const f of ['mini/index.html', 'lastfm/index.html']) {
  const html = fs.readFileSync(path.join(SRC, 'windows', f), 'utf8');
  const keys = [...html.matchAll(/data-(?:i18n(?:-title)?|title-key)="([^"]+)"|tr\('([^']+)'/g)].map(m => m[1] || m[2]);
  assert(keys.length > 5, `Schlüssel in ${f}`);
  for (const k of keys) assert(k in STRINGS.de, `${k} (${f}) fehlt`);
  const win = f.startsWith('mini') ? 'mini' : 'lastfm';
  i18n.init('de');
  const strings = i18n.windowStrings(win);
  for (const k of keys) assert(k in strings, `${k} wird an das Fenster ${win} geliefert`);
}
console.log('2 Fenster-Texte vollständig: ok');

// 3) Systemsprache
i18n.init('auto');
assert.strictEqual(i18n.lang(), 'en');
process.env.LANG = 'de_DE.UTF-8';
assert.strictEqual(i18n.systemLanguage(), 'de');
process.env.LANG = 'fr_FR.UTF-8';
assert.strictEqual(i18n.systemLanguage(), 'en', 'andere Sprachen → Englisch');
process.env.LANG = 'en_US.UTF-8';
assert.strictEqual(i18n.t('sleep.minutes', { minutes: 15 }), '15 minutes');
console.log('3 Systemsprache erkannt, andere Sprachen → Englisch: ok');

// 4) App startet englisch und schaltet per Menü um
require(SRC + '/main.js');
const ctx = require(SRC + '/lib/context');
const e = require('electron');

(async () => {
  await flush();
  const labels = (m) => m.map(i => i.label).filter(Boolean);
  assert.deepStrictEqual(labels(global.__appMenu).slice(0, 3), ['Account', 'Edit', 'Playback']);
  assert(labels(global.__trayMenu).includes('Quit'));

  // Sprachmenü: Systemsprache + Deutsch + English
  const settingsMenu = global.__appMenu.find(i => i.label === 'Settings');
  const langMenu = settingsMenu.submenu.find(i => i.label === 'Sprache / Language');
  assert(langMenu, 'Sprachmenü');
  assert.deepStrictEqual(langMenu.submenu.filter(i => i.type === 'radio').map(i => [i.label, i.checked]),
    [['System language (English)', true], ['Deutsch', false], ['English', false]]);

  // Mini-Player öffnen, dann auf Deutsch umschalten
  require(SRC + '/lib/miniplayer').open();
  const mini = ctx.miniWindow;
  assert.strictEqual(mini.opts.title, 'YT Music mini player');
  langMenu.submenu.find(i => i.label === 'Deutsch').click();
  await flush();
  assert.deepStrictEqual(labels(global.__appMenu).slice(0, 3), ['Konto', 'Bearbeiten', 'Wiedergabe']);
  assert(labels(global.__trayMenu).includes('Beenden'));
  assert.strictEqual(mini.title, 'YT Music Mini-Player', 'offenes Fenster übernimmt die Sprache');
  assert(global.__log.some(l => l === 'reload'), 'Mini-Player neu geladen');
  await flush(400);
  const stored = JSON.parse(fs.readFileSync(path.join(process.env.TESTDIR, 'settings.json'), 'utf8'));
  assert.strictEqual(stored.language, 'de', 'Sprache gespeichert');
  console.log('4 Menüs englisch, Umschalten auf Deutsch wirkt sofort und bleibt gespeichert: ok');

  // 5) Texte für die Fenster nur an lokale Seiten
  const handler = e.ipcMain._l['i18n:strings'];
  const ev = (url) => ({ senderFrame: { url }, returnValue: undefined });
  const local = ev('file:///opt/YT%20Music%20Desktop/resources/app.asar/src/windows/mini/index.html');
  handler(local, 'mini');
  assert.strictEqual(local.returnValue.lang, 'de');
  assert.strictEqual(local.returnValue.strings['mini.nothing'], 'Nichts wird abgespielt');
  const remote = ev('https://music.youtube.com/');
  handler(remote, 'mini');
  assert.deepStrictEqual(remote.returnValue.strings, {}, 'keine Texte an fremde Seiten');
  console.log('5 Fenster-Texte nur für lokale Seiten: ok');

  // 6) Offline-Seite in der gewählten Sprache
  ctx.mainWindow.webContents.emit('did-fail-load', {}, -106, 'offline', 'https://music.youtube.com/', true);
  assert(global.__log.some(l => l.startsWith('winload data:text/html')), 'Offline-Seite geladen');
  console.log('6 Offline-Seite: ok');

  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
