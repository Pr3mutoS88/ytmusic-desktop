'use strict';
// Leistung auf älterer Hardware – ausführen mit: npm test
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' });
Object.defineProperty(process.versions, 'electron', { value: '39.0.0' });
const path = require('path'), fs = require('fs'), assert = require('assert');
const Module = require('module'); const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) { return r === 'electron' ? path.join(__dirname, 'electron-mock.js') : orig.call(this, r, ...a); };
const SRC = path.join(__dirname, '..', 'src');
const flush = (ms = 150) => new Promise(r => setTimeout(r, ms));
const STARTUP = path.join(process.env.TESTDIR, 'startup.json');

// 1) Erkennung älterer Hardware
const perf = require(SRC + '/lib/performance');
const flags = (list) => ['fpu', 'vme', 'de', 'pse', 'tsc', 'msr', ...list];
assert.strictEqual(perf.isOlderHardware({ cores: 2, flags: flags(['sse4_1']) }), true, 'Core 2 Duo');
assert.strictEqual(perf.isOlderHardware({ cores: 8, flags: flags(['avx']) }), true, 'Sandy/Ivy Bridge ohne AVX2');
assert.strictEqual(perf.isOlderHardware({ cores: 8, flags: flags(['avx', 'avx2']) }), false, 'aktueller Prozessor');
assert.strictEqual(perf.isOlderHardware({ cores: 2, flags: flags(['avx', 'avx2']) }), true, 'nur zwei Kerne');
assert.strictEqual(perf.isOlderHardware({ cores: 4, flags: [] }), false, 'unbekannte Flags → nicht raten');
console.log('1 Ältere Hardware wird erkannt: ok');

// 2) Grafikbeschleunigung aus startup.json wird vor dem Start abgeschaltet
fs.writeFileSync(STARTUP, JSON.stringify({ hardwareAcceleration: false }));
require(SRC + '/main.js');
assert(global.__log.includes('gpu-off'), 'disableHardwareAcceleration vor dem Start');
console.log('2 Grafikbeschleunigung aus den Starteinstellungen: ok');

const ctx = require(SRC + '/lib/context');
const settings = require(SRC + '/lib/settings');
const e = require('electron');

(async () => {
  await flush();

  // 3) Modus für ältere Rechner: nur das Hauptfenster bekommt die Antwort
  const handler = e.ipcMain._l['perf:mode'];
  const ask = (sender) => { const ev = { sender, returnValue: undefined }; handler(ev); return ev.returnValue.light; };
  const askAudio = (sender) => { const ev = { sender, returnValue: undefined }; handler(ev); return ev.returnValue.audioOnly; };
  perf.setLightMode('on');
  assert.strictEqual(settings.get('lightMode'), 'on');
  assert(global.__log.includes('reload'), 'Seite lädt neu, um Formate neu abzufragen');
  assert.strictEqual(ask(ctx.mainWindow.webContents), true);
  assert.strictEqual(ask({ id: -1 }), false, 'fremde Absender bekommen nichts');
  perf.setLightMode('off');
  assert.strictEqual(ask(ctx.mainWindow.webContents), false);
  perf.setLightMode('auto');
  assert.strictEqual(ask(ctx.mainWindow.webContents), perf.isOlderHardware());
  console.log('3 Modus für ältere Rechner schaltbar, nur fürs Hauptfenster: ok');

  // 3b) Nur Ton: standardmäßig an, abschaltbar, nur fürs Hauptfenster
  assert.strictEqual(askAudio(ctx.mainWindow.webContents), true, 'Standard: nur Ton');
  assert.strictEqual(askAudio({ id: -1 }), false);
  const reloads = global.__log.filter(l => l === 'reload').length;
  perf.setAudioOnly(false);
  await flush();
  assert.strictEqual(askAudio(ctx.mainWindow.webContents), false);
  assert.strictEqual(global.__log.filter(l => l === 'reload').length, reloads + 1, 'Seite lädt neu');
  const audioItem = global.__appMenu.find(i => i.label === 'Einstellungen').submenu.find(i => i.label === 'Nur Ton (keine Videos)');
  assert(audioItem && audioItem.checked === false, 'Menüpunkt Nur Ton');
  perf.setAudioOnly(true);
  // CSS wird nur auf music.youtube.com eingefügt
  const css = [];
  const wc = ctx.mainWindow.webContents;
  wc.insertCSS = (c) => { css.push(c); return Promise.resolve(); };
  wc.emit('dom-ready');
  assert(css.some(c => c.includes('#song-video')), 'Videofläche ausgeblendet');
  console.log('3b Nur Ton standardmäßig an, schaltbar, nur fürs Hauptfenster: ok');

  // 4) Menü zeigt Leistung mit drei Stufen und dem Schalter für die Grafik
  const settingsMenu = global.__appMenu.find(i => i.label === 'Einstellungen');
  const perfMenu = settingsMenu.submenu.find(i => i.label === 'Leistung');
  assert(perfMenu, 'Menü Leistung');
  assert.strictEqual(perfMenu.submenu.filter(i => i.type === 'radio').length, 3);
  const gpuItem = perfMenu.submenu.find(i => i.type === 'checkbox');
  assert.strictEqual(gpuItem.checked, false, 'zeigt: Grafikbeschleunigung aus');
  console.log('4 Menü Leistung: ok');

  // 5) Wiederholte GPU-Abstürze schalten die Grafikbeschleunigung ab
  fs.writeFileSync(STARTUP, JSON.stringify({ hardwareAcceleration: true }));
  // Zustand wie bei eingeschalteter Grafik herstellen
  perf.onChildGone({ type: 'Utility', reason: 'crashed' });
  const before = global.__log.filter(l => String(l).startsWith('notify')).length;
  await perf.setGpuEnabled(true); // Dialog im Mock: "Später"
  for (let i = 0; i < 3; i++) perf.onChildGone({ type: 'GPU', reason: 'crashed', exitCode: 139 });
  const stored = JSON.parse(fs.readFileSync(STARTUP, 'utf8'));
  assert.strictEqual(stored.gpuAutoOff, true, 'für den nächsten Start gemerkt');
  assert.strictEqual(perf.gpuEnabled(), false);
  const notes = global.__log.filter(l => String(l).startsWith('notify'));
  assert.strictEqual(notes.length, before + 1, 'genau ein Hinweis');
  perf.onChildGone({ type: 'GPU', reason: 'crashed' });
  assert.strictEqual(global.__log.filter(l => String(l).startsWith('notify')).length, before + 1, 'kein zweiter Hinweis');
  // Von Hand wieder einschalten hebt die automatische Abschaltung auf
  await perf.setGpuEnabled(true);
  assert.strictEqual(JSON.parse(fs.readFileSync(STARTUP, 'utf8')).gpuAutoOff, false);
  console.log('5 GPU-Abstürze → Grafikbeschleunigung aus, einmaliger Hinweis: ok');

  process.exit(0);
})().catch((err) => { console.error(err); process.exit(1); });
