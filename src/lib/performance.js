'use strict';

// Leistung auf älterer Hardware
//
// 1. Modus für ältere Rechner (Einstellung "lightMode": 'auto' | 'on' | 'off')
//    YouTube liefert Videos sonst oft als AV1 oder VP9 in Full HD. Ältere
//    Prozessoren schaffen das Dekodieren nicht in Echtzeit – die Wiedergabe
//    puffert und bleibt stehen. Im Modus für ältere Rechner meldet die Seite
//    nur H.264 bis 720p mit höchstens 30 Bildern/s als abspielbar (das macht
//    main-preload.js). Der Ton ist davon nicht betroffen.
//    'auto' schaltet ihn ein, wenn der Prozessor kein AVX2 kann (vor etwa 2013)
//    oder höchstens zwei Kerne hat.
//
// 2. Grafikbeschleunigung
//    Muss vor dem Start von Electron feststehen, deshalb in einer eigenen
//    kleinen Datei (startup.json), die synchron gelesen wird. Stürzt der
//    Grafikprozess wiederholt ab, schaltet die App sie für die nächsten Starts
//    selbst ab und bietet einen Neustart an.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { app, ipcMain } = require('electron');
const ctx = require('./context');
const log = require('./log');
const { writeJson, readJson } = require('./storage');

const GPU_CRASH_LIMIT = 3;
const GPU_FAILURES = new Set(['crashed', 'killed', 'oom', 'launch-failed', 'abnormal-exit', 'integrity-failure']);

let startupFile = null;
let startup = { hardwareAcceleration: true, gpuAutoOff: false };
let gpuCrashes = 0;
let gpuNotified = false;

// ---- Hardware erkennen ------------------------------------------------------

let cachedCpu = null;

function cpuInfo() {
  if (cachedCpu) return cachedCpu;
  let flags = '';
  let model = '';
  try {
    const text = fs.readFileSync('/proc/cpuinfo', 'utf8');
    flags = (/^flags\s*:\s*(.*)$/m.exec(text) || [])[1] || '';
    model = (/^model name\s*:\s*(.*)$/m.exec(text) || [])[1] || '';
  } catch { /* nicht Linux */ }
  const cores = (os.cpus() || []).length;
  cachedCpu = { model: model || (os.cpus()[0] || {}).model || '?', cores, flags: flags.split(/\s+/).filter(Boolean) };
  return cachedCpu;
}

function isOlderHardware(info = cpuInfo()) {
  const knowsFlags = info.flags.length > 5;
  return (knowsFlags && !info.flags.includes('avx2')) || (info.cores > 0 && info.cores <= 2);
}

// ---- Modus für ältere Rechner ----------------------------------------------

function lightChoice() {
  const v = require('./settings').get('lightMode');
  return ['on', 'off'].includes(v) ? v : 'auto';
}

function isLight() {
  const choice = lightChoice();
  return choice === 'on' || (choice === 'auto' && isOlderHardware());
}

function setLightMode(value) {
  require('./settings').set('lightMode', value);
  ctx.refreshMenus();
  // Die Seite muss neu laden, damit sie die Videoformate neu abfragt
  const w = ctx.mainWindow;
  if (w && !w.isDestroyed()) w.webContents.reload();
  log.info(`Modus für ältere Rechner: ${value} → ${isLight() ? 'an' : 'aus'}`);
}

// ---- Nur Ton ----------------------------------------------------------------

const AUDIO_ONLY_CSS = `
  ytmusic-player #song-video { visibility: hidden !important; }
  ytmusic-player[video-mode] { background-color: transparent !important; }
  ytmusic-player[video-mode] #song-image { display: block !important; visibility: visible !important; opacity: 1 !important; background: transparent !important; }
  ytmusic-player[video-mode] #song-image img { object-fit: contain !important; }
  ytmusic-av-toggle { display: none !important; }
`;

function isAudioOnly() {
  return require('./settings').get('audioOnly') !== false;
}

function setAudioOnly(enabled) {
  require('./settings').set('audioOnly', enabled);
  ctx.refreshMenus();
  const w = ctx.mainWindow;
  if (w && !w.isDestroyed()) w.webContents.reload();
  log.info(`Nur Ton: ${enabled ? 'an' : 'aus'}`);
}

const cssAttached = new WeakSet();
function attachAudioOnlyCss(wc) {
  if (cssAttached.has(wc)) return;
  cssAttached.add(wc);
  wc.on('dom-ready', () => {
    let host = '';
    try { host = new URL(wc.getURL()).hostname; } catch { /* egal */ }
    if (host === 'music.youtube.com' && isAudioOnly()) wc.insertCSS(AUDIO_ONLY_CSS).catch(() => {});
  });
}

// ---- Grafikbeschleunigung ---------------------------------------------------

function loadStartup() {
  startupFile = path.join(app.getPath('userData'), 'startup.json');
  const data = readJson(startupFile, {}) || {};
  startup = {
    hardwareAcceleration: data.hardwareAcceleration !== false,
    gpuAutoOff: data.gpuAutoOff === true
  };
}

function saveStartup() {
  try { writeJson(startupFile, startup); } catch (err) { log.warn('startup.json nicht gespeichert', err); }
}

function gpuEnabled() {
  return startup.hardwareAcceleration && !startup.gpuAutoOff;
}

// Vor app.whenReady() aufrufen
function applyEarly() {
  loadStartup();
  if (!gpuEnabled()) app.disableHardwareAcceleration();
}

function relaunch() {
  app.relaunch();
  require('./menu').quit();
}

async function setGpuEnabled(enabled) {
  startup.hardwareAcceleration = enabled;
  if (enabled) startup.gpuAutoOff = false;
  saveStartup();
  ctx.refreshMenus();
  const { dialog } = require('electron');
  const { t } = require('./i18n');
  const { response } = await dialog.showMessageBox(ctx.mainWindow && !ctx.mainWindow.isDestroyed() ? ctx.mainWindow : undefined, {
    type: 'question',
    title: t('perf.gpu'),
    message: t('perf.restartMessage'),
    buttons: [t('perf.restartNow'), t('perf.restartLater')],
    defaultId: 0,
    cancelId: 1
  });
  if (response === 0) relaunch();
}

function onChildGone(details) {
  if (details.type !== 'GPU' || !GPU_FAILURES.has(details.reason)) return;
  gpuCrashes += 1;
  log.warn(`Grafikprozess abgestürzt (${gpuCrashes}×)`, details);
  if (gpuCrashes < GPU_CRASH_LIMIT || !gpuEnabled() || gpuNotified) return;
  gpuNotified = true;
  startup.gpuAutoOff = true;
  saveStartup();
  ctx.refreshMenus();
  const { t } = require('./i18n');
  require('./notifications').notify({
    title: t('perf.gpuOffTitle'),
    body: t('perf.gpuOffBody'),
    duration: 0,
    urgency: 'normal',
    onClick: relaunch
  });
}

// ---- Protokoll, IPC ---------------------------------------------------------

function logHardware() {
  const info = cpuInfo();
  let gpu = '';
  try { gpu = JSON.stringify(app.getGPUFeatureStatus()); } catch { /* egal */ }
  log.info(`Hardware: ${info.model} · ${info.cores} Kerne · AVX2 ${info.flags.includes('avx2') ? 'ja' : 'nein'}` +
    ` · Modus für ältere Rechner ${isLight() ? 'an' : 'aus'} (${lightChoice()})` +
    ` · Grafikbeschleunigung ${gpuEnabled() ? 'an' : 'aus'}${startup.gpuAutoOff ? ' (automatisch abgeschaltet)' : ''}`);
  if (gpu) log.info(`GPU-Status: ${gpu}`);
  if (typeof app.getGPUInfo !== 'function') return;
  app.getGPUInfo('basic').then((g) => {
    const devices = (g.gpuDevice || []).map((d) => `${d.vendorString || d.vendorId}:${d.deviceString || d.deviceId}${d.driverVendor ? ' ' + d.driverVendor : ''}`);
    log.info(`Grafikkarte: ${devices.join(', ') || '?'}`);
  }).catch(() => { /* egal */ });
}

function init() {
  app.on('child-process-gone', (event, details) => onChildGone(details));

  // Das Hauptfenster fragt beim Laden: nur Ton? leichte Videoformate?
  ipcMain.on('perf:mode', (event) => {
    const w = ctx.mainWindow;
    const own = !!(w && !w.isDestroyed() && event.sender === w.webContents);
    event.returnValue = { light: own && isLight(), audioOnly: own && isAudioOnly() };
  });

  logHardware();
}

module.exports = {
  applyEarly, init, isLight, isAudioOnly, setAudioOnly, attachAudioOnlyCss, lightChoice, setLightMode, isOlderHardware, cpuInfo,
  gpuEnabled, setGpuEnabled, gpuAutoOff: () => startup.gpuAutoOff, onChildGone
};
