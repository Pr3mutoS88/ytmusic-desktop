'use strict';
// Test mit nachgebautem Electron – ausführen mit: npm test
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' });
Object.defineProperty(process.versions, 'electron', { value: '39.0.0' });
const path = require('path'), fs = require('fs'), assert = require('assert');
const Module = require('module'); const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) { return r === 'electron' ? path.join(__dirname, 'electron-mock.js') : orig.call(this, r, ...a); };
const fakeNow = { t: Date.now() }; Date.now = () => fakeNow.t;
const SRC = path.join(__dirname, '..', 'src'), DIR = process.env.TESTDIR;
const flush = (ms = 150) => new Promise(r => setTimeout(r, ms));
const has = (p) => (global.__log || []).some(l => l.includes(p));

// Beschädigte Einstellungen + gültige Sicherung vorbereiten
fs.writeFileSync(path.join(DIR, 'settings.json'), '{ kaputt');
fs.writeFileSync(path.join(DIR, 'settings.json.bak'), JSON.stringify({ trackNotifications: false, zoomFactor: 1.3 }));

require(SRC + '/main.js');
const ctx = require(SRC + '/lib/context');
const e = require('electron');
const settings = require(SRC + '/lib/settings');

(async () => {
  await flush();
  // 1) Wiederherstellung aus .bak
  assert.strictEqual(settings.get('trackNotifications'), false, 'restored from backup');
  assert.strictEqual(settings.get('zoomFactor'), 1.3);
  console.log('1 Beschädigte Einstellungen → aus Sicherung geladen: ok');

  // 2) Last.fm verbinden, Secrets verschlüsselt auf Platte
  const lf = require(SRC + '/lib/lastfm');
  lf.openSettings();
  const sw = global.__windows[global.__windows.length - 1];
  const ev = { sender: sw.webContents };
  global.__lfResp = { token: 'TOK' };
  await e.ipcMain._h['lastfm:start'](ev, 'KEY', 'SECRET');
  global.__lfResp = { session: { key: 'SK123', name: 'max' } };
  await e.ipcMain._h['lastfm:finish'](ev);
  await flush(); // Verschlüsselung läuft asynchron
  settings.saveNow();
  const disk = JSON.parse(fs.readFileSync(path.join(DIR, 'settings.json'), 'utf8'));
  assert(disk.lastfm.apiSecret.enc && disk.lastfm.sessionKey.enc, 'secrets encrypted');
  assert(!JSON.stringify(disk).includes('SK123') && !JSON.stringify(disk).includes('"SECRET"'));
  const mode = (fs.statSync(path.join(DIR, 'settings.json')).mode & 0o777).toString(8);
  await settings.load();
  assert.strictEqual(settings.lastfm().sessionKey, 'SK123', 'decrypts on load');
  console.log('2 Last.fm-Schlüssel verschlüsselt gespeichert, Rechte', mode, ': ok');

  // 2b) Klartext-Schlüssel einer älteren Version werden beim Laden verschlüsselt
  const legacy = JSON.parse(fs.readFileSync(path.join(DIR, 'settings.json'), 'utf8'));
  legacy.lastfm.sessionKey = 'ALT-KLARTEXT';
  fs.writeFileSync(path.join(DIR, 'settings.json'), JSON.stringify(legacy));
  await settings.load();
  assert.strictEqual(settings.lastfm().sessionKey, 'ALT-KLARTEXT');
  await flush(500);
  const migrated = fs.readFileSync(path.join(DIR, 'settings.json'), 'utf8');
  assert(!migrated.includes('ALT-KLARTEXT') && JSON.parse(migrated).lastfm.sessionKey.enc, 'migrated to encrypted');
  settings.setLastfm({ sessionKey: 'SK123' });
  await flush(500);
  console.log('2b Klartext-Schlüssel älterer Versionen werden verschlüsselt: ok');

  // 3) Scrobble an der Schwelle – ohne Titelwechsel
  global.__log = [];
  const song = { hasTrack: true, title: 'Lied', artist: 'Band', album: '', art: '', playing: true, position: 0, duration: 200, isAd: false };
  ctx.events.emit('track', song);
  for (let i = 1; i <= 101; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...song, position: i }); }
  await flush();
  assert(has('method=track.scrobble') && has('Lied'), 'scrobbled at threshold');
  const count = global.__log.filter(l => l.includes('method=track.scrobble')).length;
  for (let i = 102; i <= 150; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...song, position: i }); }
  await flush();
  assert.strictEqual(global.__log.filter(l => l.includes('method=track.scrobble')).length, count, 'no double scrobble');
  console.log('3 Scrobble bei Erreichen der Schwelle, kein Doppel-Scrobble: ok');

  // 4) Offline → Warteschlange auf Platte → später nachgereicht
  global.__offline = true; global.__log = [];
  const song2 = { ...song, title: 'Offline-Lied' };
  ctx.events.emit('track', song2);
  for (let i = 1; i <= 101; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...song2, position: i }); }
  await flush();
  const q = JSON.parse(fs.readFileSync(path.join(DIR, 'lastfm-queue.json'), 'utf8'));
  assert(q.length === 1 && q[0].track === 'Offline-Lied', 'queued on disk');
  global.__offline = false; global.__log = [];
  global.__lfResp = { scrobbles: {} };
  ctx.events.emit('track', { ...song, title: 'Nächstes' });
  for (let i = 1; i <= 101; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...song, title: 'Nächstes', position: i }); }
  await flush();
  assert(has('Offline-Lied'), 'queued item resent');
  const q2 = JSON.parse(fs.readFileSync(path.join(DIR, 'lastfm-queue.json'), 'utf8'));
  assert.strictEqual(q2.length, 0, 'queue emptied');
  console.log('4 Offline-Scrobble in Warteschlange gespeichert und nachgereicht: ok');

  // 5) Wiederholung desselben Titels → neuer Scrobble
  global.__log = [];
  ctx.events.emit('tick', { ...song, title: 'Nächstes', position: 1 });
  for (let i = 2; i <= 102; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...song, title: 'Nächstes', position: i }); }
  await flush();
  assert(has('method=track.scrobble') && has('N%C3%A4chstes'), 'repeat scrobbled');
  console.log('5 Wiederholter Titel wird erneut gescrobbelt: ok');

  // 6) Ungültige Sitzung → getrennt + Hinweis
  global.__log = [];
  global.__lfResp = { error: 9, message: 'Invalid session key' };
  ctx.events.emit('track', { ...song, title: 'X' });
  await flush();
  assert(!lf.isConnected() && has('notify Last.fm getrennt'), 'disconnect on error 9');
  console.log('6 Ungültige Last.fm-Sitzung → getrennt mit Hinweis: ok');

  // 7) Absturz-Erholung
  global.__log = [];
  ctx.mainWindow.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
  await flush(1700);
  assert(has('winload https://music.youtube.com/'), 'reload after crash');
  assert(fs.readFileSync(path.join(DIR, 'logs', 'main.log'), 'utf8').includes('Seite abgestürzt'));
  console.log('7 Abgestürzte Seite wird neu geladen und protokolliert: ok');
  for (let i = 0; i < 3; i++) ctx.mainWindow.webContents.emit('render-process-gone', {}, { reason: 'crashed' });
  await flush(1700);
  assert(has('winload data:text/html'), 'crash loop guard');
  console.log('8 Schutz vor Absturz-Schleife: ok');

  // 9) Hängende Seite blockiert Abfragen nicht dauerhaft
  global.__hang = true; global.__log = [];
  await flush(4500);
  global.__hang = false;
  global.__pageState = { ...song, title: 'Nach dem Hänger', position: 5 };
  ctx.mainWindow.hide();
  await flush(2200);
  assert(has('notify Nach dem Hänger') || ctx.tray.tip.includes('Nach dem Hänger'), 'polling recovered');
  console.log('9 Abfrage erholt sich nach hängender Seite: ok');

  // 10) Unerwarteter Fehler stürzt nicht ab
  process.emit('uncaughtException', new Error('Testfehler'));
  assert(fs.readFileSync(path.join(DIR, 'logs', 'main.log'), 'utf8').includes('Testfehler'));
  console.log('10 Unerwarteter Fehler wird protokolliert: ok');

  console.log('\nALL STABILITY TESTS PASSED');
  process.exit(0);
})().catch(err => { console.error('TEST FAILED:', err); process.exit(1); });
