'use strict';
// Test mit nachgebautem Electron – ausführen mit: npm test
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' }); Object.defineProperty(process.versions, 'electron', { value: '39.0.0' });
const path = require('path');
const Module = require('module');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, ...rest) {
  if (req === 'electron') return path.join(__dirname, 'electron-mock.js');
  return origResolve.call(this, req, ...rest);
};
const fakeNow = { t: Date.now() };
const realNow = Date.now; Date.now = () => fakeNow.t;
const SRC = path.join(__dirname, '..', 'src');
require(SRC + '/main.js');
const ctx = require(SRC + '/lib/context');
const e = require('electron');
const assert = require('assert');
const flush = () => new Promise(r => setTimeout(r, 120));

(async () => {
  await flush();
  // 1) Startup
  assert(ctx.mainWindow, 'main window created');
  assert(ctx.tray, 'tray created');
  assert.strictEqual(ctx.mainWindow.opts.skipTaskbar, true, 'skipTaskbar default');
  const labels = (m) => m.map(i => i.label).filter(Boolean);
  console.log('APP MENU:', labels(global.__appMenu).join(' | '));
  console.log('TRAY MENU:', labels(global.__trayMenu).join(' | '));

  // 2) Player tick + track event -> notification (window not in front)
  ctx.mainWindow.hide();
  global.__pageState = { hasTrack: true, title: 'Song A', artist: 'Artist A', album: 'Alb', art: '', playing: true, position: 1, duration: 200, isAd: false };
  const player = require(SRC + '/lib/player');
  // drive polls manually
  const poll = async () => { await new Promise(r => setTimeout(r, 1050)); };
  await poll();
  assert(global.__log.some(l => l.startsWith('notify Song A')), 'track notification');
  console.log('TOOLTIP:', ctx.tray.tip);

  // 3) Last.fm: connect flow via IPC
  const fromWin = () => ({ sender: null });
  const lf = require(SRC + '/lib/lastfm');
  lf.openSettings();
  const sw = global.__windows[global.__windows.length - 1];
  const ev = { sender: sw.webContents };
  global.__lfResp = { token: 'TOK' };
  await e.ipcMain._h['lastfm:start'](ev, 'KEY', 'SECRET');
  global.__lfResp = { session: { key: 'SK', name: 'max' } };
  const user = await e.ipcMain._h['lastfm:finish'](ev);
  assert.strictEqual(user, 'max');
  assert(lf.isActive(), 'lastfm active');
  // signature check against known md5
  const crypto = require('crypto');
  const sig = crypto.createHash('md5').update('api_keyKEYmethodauth.getTokenSECRET').digest('hex');
  assert(global.__log.some(l => l.includes('api_sig=' + sig)), 'signature correct');
  console.log('LASTFM menu label:', lf.menuLabel());

  // 4) Scrobble rules: listen 110s of 200s track -> scrobble at next track
  global.__log = [];
  for (let i = 0; i < 110; i++) {
    fakeNow.t += 1000;
    global.__pageState = { ...global.__pageState, position: 1 + i };
    ctx.events.emit('tick', global.__pageState);
  }
  global.__pageState = { hasTrack: true, title: 'Song B', artist: 'Artist B', album: '', art: '', playing: true, position: 0, duration: 180, isAd: false };
  ctx.events.emit('track', global.__pageState, 'x');
  await flush();
  const scrobbled = global.__log.some(l => l.includes('method=track.scrobble') && l.includes('Song+A'));
  const nowPlaying = global.__log.some(l => l.includes('method=track.updateNowPlaying') && l.includes('Song+B'));
  console.log('SCROBBLE Song A:', scrobbled, '| NOW PLAYING Song B:', nowPlaying);
  assert(scrobbled && nowPlaying);
  // Song B only 20s -> no scrobble on next track
  global.__log = [];
  for (let i = 0; i < 20; i++) { fakeNow.t += 1000; ctx.events.emit('tick', { ...global.__pageState, position: i }); }
  ctx.events.emit('track', { ...global.__pageState, title: 'Song C' }, 'x');
  await flush();
  assert(!global.__log.some(l => l.includes('track.scrobble')), 'no scrobble for short listen');
  console.log('SHORT LISTEN not scrobbled: ok');

  // 5) Sleep timer end-of-track
  const st = require(SRC + '/lib/sleep-timer');
  const trayItems = () => global.__trayMenu;
  const sleepMenu = global.__trayMenu.find(i => i.label && i.label.startsWith('Sleep-Timer'));
  sleepMenu.submenu.find(i => i.label === 'Ende des aktuellen Titels').click();
  await flush();
  console.log('SLEEP label:', st.label());
  ctx.events.emit('tick', { hasTrack: true, title: 'Song C', artist: 'Artist B', playing: true, position: 178, duration: 180, isAd: false });
  await flush();
  console.log('SLEEP after end:', st.label(), '| active:', st.isActive());
  assert(!st.isActive());

  // 6) Mini player open + state send
  const mini = require(SRC + '/lib/miniplayer');
  mini.open();
  const mw = ctx.miniWindow; mw.emit('ready-to-show');
  global.__log = [];
  ctx.events.emit('tick', { hasTrack: true, title: 'X', playing: true });
  assert(global.__log.some(l => l === 'send mini:state'), 'mini receives state');
  console.log('MINI file:', path.relative(SRC, mw.file), '| alwaysOnTop:', mw.opts.alwaysOnTop);
  await flush();
  console.log('TRAY mini checked:', global.__trayMenu.find(i => i.label === 'Mini-Player').checked);

  // 6b) Mini-Player: nicht im Dock, Schließen entfernt das Fenster vollständig
  assert.strictEqual(mw.opts.type, 'utility', 'mini player is a utility window');
  mw.emit('show');
  assert.strictEqual(mw.skip, true, 'skipTaskbar applied after show');
  mini.close();
  await flush();
  assert(mw.isDestroyed() && ctx.miniWindow === null, 'mini window destroyed on close');
  assert.strictEqual(global.__trayMenu.find(i => i.label === 'Mini-Player').checked, false);
  console.log('MINI close → destroyed, menu unchecked: ok');

  // 7) Power suspend pause, taskbar toggle
  e.powerMonitor.emit('suspend');
  require(SRC + '/lib/window').setShowInTaskbar(true);
  assert.strictEqual(ctx.mainWindow.skip, false);

  // 8) Session watch: logout cookie removal -> warning
  global.__log = [];
  const settings = require(SRC + '/lib/settings');
  settings.set('wasLoggedIn', true);
  e.session.fromPartition().cookies.get = async () => [];
  e.session.fromPartition().cookies.emit('changed', {}, { name: 'SAPISID' }, 'expired', true);
  console.log('waiting for logout check …');
  await new Promise(r => setTimeout(r, 5300));
  console.log('LOGOUT WARNING:', global.__log.filter(l => l.startsWith('notify')).join(' / '));
  assert(global.__log.some(l => l.startsWith('notify Von YouTube abgemeldet')));

  // 8b) Berechtigungen: nur Vollbild/Zwischenablage, nur für YouTube/Google
  const ses = e.session.fromPartition();
  const ask = (perm, url) => new Promise((r) => ses._req(null, perm, r, { requestingUrl: url }));
  assert.strictEqual(await ask('fullscreen', 'https://music.youtube.com/'), true);
  assert.strictEqual(await ask('media', 'https://music.youtube.com/'), false);
  assert.strictEqual(await ask('notifications', 'https://music.youtube.com/'), false);
  assert.strictEqual(await ask('fullscreen', 'https://evil.example/'), false);
  assert.strictEqual(ses._check(null, 'fullscreen', 'https://music.youtube.com'), true);
  assert.strictEqual(ses._check(null, 'media', 'https://music.youtube.com'), false);
  assert.strictEqual(ses._check(null, 'fullscreen', 'https://evil.example'), false);
  assert.strictEqual(ses._dev({ deviceType: 'usb' }), false);
  console.log('PERMISSIONS request/check/device: ok');

  // 9) Firefox-Kennung folgt dem Release-Rhythmus
  const { currentFirefoxVersion } = require(SRC + '/lib/constants');
  assert.strictEqual(currentFirefoxVersion(Date.UTC(2025, 10, 11)), '145.0'); // echtes Firefox 145
  console.log('FIREFOX version formula: ok');

  console.log('\nALL TESTS PASSED');
  process.exit(0);
})().catch(err => { console.error('TEST FAILED:', err); process.exit(1); });
