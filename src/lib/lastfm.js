'use strict';

// Last.fm-Scrobbling
//
// Regeln laut Last.fm: Ein Titel wird gescrobbelt, wenn er länger als 30 s ist
// und mindestens zur Hälfte (höchstens 4 Minuten) gehört wurde. Zu Beginn wird
// er als "Now Playing" gemeldet. Gezählt wird echte Hörzeit – Vorspulen zählt nicht.
//
// Für die Anbindung braucht man ein eigenes, kostenloses Last.fm-API-Konto
// (API-Key + Secret): https://www.last.fm/api/account/create

const { app, BrowserWindow, ipcMain, net, shell } = require('electron');
const crypto = require('crypto');
const path = require('path');
const ctx = require('./context');
const settings = require('./settings');
const log = require('./log');
const { readJson, writeJson } = require('./storage');
const { notify } = require('./notifications');
const { appIcon, lockDown } = require('./util');
const { t } = require('./i18n');

const API = 'https://ws.audioscrobbler.com/2.0/';
const MAX_QUEUE = 200;

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
function sign(params, secret) {
  const base = Object.keys(params).sort()
    .filter((k) => k !== 'format' && k !== 'callback')
    .map((k) => k + params[k]).join('');
  return crypto.createHash('md5').update(base + secret, 'utf8').digest('hex');
}

async function call(method, params = {}, { post = false, signed = true } = {}) {
  const cfg = settings.lastfm();
  const p = { ...params, method, api_key: cfg.apiKey };
  if (signed) p.api_sig = sign(p, cfg.apiSecret);
  p.format = 'json';
  const body = new URLSearchParams(p).toString();

  // Ohne Antwort nach 15 s abbrechen, damit nichts hängen bleibt
  const signal = AbortSignal.timeout(15000);
  const res = post
    ? await net.fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal })
    : await net.fetch(`${API}?${body}`, { signal });
  const json = await res.json().catch(() => ({}));
  if (json.error) {
    const err = new Error(json.message || t('lastfm.errCode', { code: json.error }));
    err.code = json.error;
    throw err;
  }
  if (!res.ok) throw new Error(t('lastfm.errHttp', { status: res.status }));
  return json;
}

function isConnected() {
  const c = settings.lastfm();
  return !!(c.apiKey && c.apiSecret && c.sessionKey);
}

function isActive() {
  return isConnected() && settings.lastfm().enabled;
}

// ---------------------------------------------------------------------------
// Anmeldung (Desktop-Auth: Token holen → im Browser bestätigen → Session)
// ---------------------------------------------------------------------------
let pendingToken = null;

async function startAuth(apiKey, apiSecret) {
  settings.setLastfm({ apiKey: apiKey.trim(), apiSecret: apiSecret.trim(), sessionKey: '', user: '' });
  const { token } = await call('auth.getToken');
  pendingToken = token;
  shell.openExternal(`https://www.last.fm/api/auth/?api_key=${encodeURIComponent(apiKey.trim())}&token=${encodeURIComponent(token)}`);
}

async function finishAuth() {
  if (!pendingToken) throw new Error(t('lastfm.errNoToken'));
  const { session } = await call('auth.getSession', { token: pendingToken });
  pendingToken = null;
  settings.setLastfm({ sessionKey: session.key, user: session.name, enabled: true });
  ctx.refreshMenus();
  return session.name;
}

function disconnect() {
  pendingToken = null;
  settings.setLastfm({ sessionKey: '', user: '', enabled: false });
  ctx.refreshMenus();
}

function setEnabled(enabled) {
  settings.setLastfm({ enabled: !!enabled && isConnected() });
  ctx.refreshMenus();
}

// ---------------------------------------------------------------------------
// Scrobbeln
//
// Ein Titel wird gescrobbelt, sobald die Hör-Schwelle erreicht ist – nicht erst
// beim nächsten Titel. So geht nichts verloren, wenn du pausierst oder die App
// beendest. Nicht gesendete Scrobbles (z. B. offline) liegen in einer
// Warteschlange auf der Platte und werden regelmäßig nachgereicht.
// ---------------------------------------------------------------------------
const RETRY_MS = 5 * 60000;
const queueFile = () => path.join(app.getPath('userData'), 'lastfm-queue.json');

let current = null;      // { title, artist, album, duration, startedAt, listened, scrobbled, lastPos }
let lastTickAt = 0;
let queue = [];
let flushing = false;
let retryTimer = null;

function loadQueue() {
  const q = readJson(queueFile(), []);
  queue = Array.isArray(q) ? q.filter((x) => x && x.track && x.artist && x.timestamp) : [];
}

function saveQueue() {
  try { writeJson(queueFile(), queue); } catch (err) { log.warn('Last.fm-Warteschlange nicht gespeichert', err.message); }
}

function trackParams(t) {
  const p = { track: t.title, artist: t.artist };
  if (t.album) p.album = t.album;
  if (t.duration) p.duration = Math.round(t.duration);
  return p;
}

function handleApiError(err, what) {
  if (err.code === 9 || err.code === 4 || err.code === 10 || err.code === 26) {
    // Sitzung ungültig, Schlüssel falsch oder gesperrt → neu verbinden nötig
    log.warn(`Last.fm: ${what} abgelehnt – Verbindung getrennt`, err.code, err.message);
    disconnect();
    notify({
      title: t('lastfm.disconnectedTitle'),
      body: t('lastfm.disconnectedBody'),
      urgency: 'normal',
      duration: 10000,
      onClick: openSettings
    });
  } else {
    log.info(`Last.fm: ${what} fehlgeschlagen, wird später erneut versucht`, err.message);
  }
}

async function nowPlaying(t) {
  if (!isActive() || !t.artist) return;
  try {
    await call('track.updateNowPlaying', { ...trackParams(t), sk: settings.lastfm().sessionKey }, { post: true });
  } catch (err) {
    handleApiError(err, 'Now Playing');
  }
}

async function flushQueue() {
  if (flushing || !isActive() || !queue.length) return;
  flushing = true;
  try {
    while (queue.length && isActive()) {
      const batch = queue.slice(0, 50);
      const params = { sk: settings.lastfm().sessionKey };
      batch.forEach((item, i) => {
        params[`track[${i}]`] = item.track;
        params[`artist[${i}]`] = item.artist;
        params[`timestamp[${i}]`] = item.timestamp;
        if (item.album) params[`album[${i}]`] = item.album;
        if (item.duration) params[`duration[${i}]`] = item.duration;
      });
      await call('track.scrobble', params, { post: true });
      queue = queue.slice(batch.length);
      saveQueue();
    }
  } catch (err) {
    handleApiError(err, 'Scrobble');
  } finally {
    flushing = false;
  }
}

function threshold(t) {
  return Math.min(t.duration / 2, 240);
}

function scrobble(t) {
  if (!t || t.scrobbled || !t.artist || !t.duration || t.duration <= 30) return;
  t.scrobbled = true;
  // Last.fm akzeptiert Scrobbles bis 14 Tage rückwirkend; Doppelte vermeiden
  const timestamp = Math.floor(t.startedAt / 1000);
  if (queue.some((q) => q.timestamp === timestamp && q.track === t.title)) return;
  queue.push({ ...trackParams(t), timestamp });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  saveQueue();
  flushQueue();
}

function newPlay(s, now) {
  current = {
    title: s.title, artist: s.artist, album: s.album, duration: s.duration,
    startedAt: now, listened: 0, scrobbled: false, lastPos: s.position || 0
  };
  nowPlaying(current);
}

function init() {
  ctx.events.on('language-changed', () => {
    if (!settingsWindow || settingsWindow.isDestroyed()) return;
    settingsWindow.setTitle(t('lastfm.windowTitle'));
    settingsWindow.webContents.reload();
  });

  loadQueue();
  retryTimer = setInterval(flushQueue, RETRY_MS);
  if (queue.length) setTimeout(flushQueue, 20000);

  ctx.events.on('track', (s) => {
    lastTickAt = Date.now();
    newPlay(s, lastTickAt);
  });

  ctx.events.on('tick', (s) => {
    const now = Date.now();
    const delta = (now - lastTickAt) / 1000;
    lastTickAt = now;
    if (!current || !s.hasTrack || s.isAd || !s.playing) return;
    if (s.title !== current.title || s.artist !== current.artist) return;
    if (!current.duration && s.duration) current.duration = s.duration;

    // Wiederholung desselben Titels: Position springt vom Ende an den Anfang
    if (s.position < 3 && current.lastPos > 30 && current.listened > 30) {
      newPlay(s, now);
      return;
    }
    current.lastPos = s.position;

    if (delta > 0 && delta < 5) current.listened += delta; // nur echte Hörzeit zählen
    if (current.duration && current.listened >= threshold(current)) scrobble(current);
  });

  // ---- Einstellungsfenster ----
  const fromSettings = (e) => settingsWindow && e.sender === settingsWindow.webContents;

  ipcMain.handle('lastfm:get', (e) => {
    if (!fromSettings(e)) return null;
    const c = settings.lastfm();
    return { apiKey: c.apiKey, hasSecret: !!c.apiSecret, user: c.user, enabled: c.enabled, connected: isConnected(), queued: queue.length };
  });
  ipcMain.handle('lastfm:start', async (e, apiKey, apiSecret) => {
    if (!fromSettings(e)) return null;
    const secret = apiSecret || settings.lastfm().apiSecret;
    if (!apiKey || !secret) throw new Error(t('lastfm.errMissingKeys'));
    await startAuth(String(apiKey), String(secret));
    return true;
  });
  ipcMain.handle('lastfm:finish', async (e) => (fromSettings(e) ? finishAuth() : null));
  ipcMain.handle('lastfm:disconnect', (e) => { if (fromSettings(e)) disconnect(); return true; });
  ipcMain.handle('lastfm:enabled', (e, on) => { if (fromSettings(e)) setEnabled(on); return isActive(); });
  ipcMain.on('lastfm:open-api-page', (e) => {
    if (fromSettings(e)) shell.openExternal('https://www.last.fm/api/account/create');
  });
}

// ---------------------------------------------------------------------------
// Einstellungsfenster
// ---------------------------------------------------------------------------
let settingsWindow = null;

function openSettings() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 480,
    height: 700, // alle drei Schritte ohne Scrollen sichtbar
    resizable: false,
    minimizable: false,
    maximizable: false,
    parent: ctx.mainWindow && ctx.mainWindow.isVisible() ? ctx.mainWindow : undefined,
    title: t('lastfm.windowTitle'),
    icon: appIcon(),
    backgroundColor: '#181818',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'windows', 'lastfm', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  settingsWindow.setMenu(null);
  lockDown(settingsWindow.webContents);
  settingsWindow.loadFile(path.join(__dirname, '..', 'windows', 'lastfm', 'index.html'));
  settingsWindow.once('ready-to-show', () => settingsWindow.show());
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

function menuLabel() {
  const c = settings.lastfm();
  if (!isConnected()) return t('lastfm.menuSetup');
  return t(c.enabled ? 'lastfm.menuUser' : 'lastfm.menuUserPaused', { user: c.user });
}

module.exports = { init, openSettings, isActive, isConnected, setEnabled, menuLabel };
