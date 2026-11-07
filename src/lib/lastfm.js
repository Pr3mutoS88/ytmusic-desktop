'use strict';

// Last.fm-Scrobbling
//
// Regeln laut Last.fm: Ein Titel wird gescrobbelt, wenn er länger als 30 s ist
// und mindestens zur Hälfte (höchstens 4 Minuten) gehört wurde. Zu Beginn wird
// er als "Now Playing" gemeldet. Gezählt wird echte Hörzeit – Vorspulen zählt nicht.
//
// Für die Anbindung braucht man ein eigenes, kostenloses Last.fm-API-Konto
// (API-Key + Secret): https://www.last.fm/api/account/create

const { BrowserWindow, ipcMain, net, shell } = require('electron');
const crypto = require('crypto');
const path = require('path');
const ctx = require('./context');
const settings = require('./settings');
const { appIcon } = require('./util');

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

  const res = post
    ? await net.fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body })
    : await net.fetch(`${API}?${body}`);
  const json = await res.json().catch(() => ({}));
  if (json.error) {
    const err = new Error(json.message || `Last.fm-Fehler ${json.error}`);
    err.code = json.error;
    throw err;
  }
  if (!res.ok) throw new Error(`Last.fm antwortet mit HTTP ${res.status}`);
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
  if (!pendingToken) throw new Error('Bitte zuerst „Mit Last.fm verbinden“ klicken.');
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
// ---------------------------------------------------------------------------
let current = null;      // { title, artist, album, duration, startedAt, listened }
let lastTickAt = 0;
let queue = [];          // fehlgeschlagene Scrobbles, werden später nachgereicht

function trackParams(t) {
  const p = { track: t.title, artist: t.artist };
  if (t.album) p.album = t.album;
  if (t.duration) p.duration = Math.round(t.duration);
  return p;
}

async function nowPlaying(t) {
  if (!isActive() || !t.artist) return;
  try {
    await call('track.updateNowPlaying', { ...trackParams(t), sk: settings.lastfm().sessionKey }, { post: true });
  } catch (err) {
    if (err.code === 9) disconnect(); // Sitzung ungültig
  }
}

async function flushQueue() {
  if (!isActive() || !queue.length) return;
  const batch = queue.slice(0, 50);
  const params = { sk: settings.lastfm().sessionKey };
  batch.forEach((s, i) => {
    params[`track[${i}]`] = s.track;
    params[`artist[${i}]`] = s.artist;
    params[`timestamp[${i}]`] = s.timestamp;
    if (s.album) params[`album[${i}]`] = s.album;
    if (s.duration) params[`duration[${i}]`] = s.duration;
  });
  try {
    await call('track.scrobble', params, { post: true });
    queue = queue.slice(batch.length);
    if (queue.length) flushQueue();
  } catch (err) {
    if (err.code === 9) disconnect();
    // sonst (z. B. offline) beim nächsten Titel erneut versuchen
  }
}

function maybeScrobble(t) {
  if (!t || !t.artist || !t.duration || t.duration <= 30) return;
  const needed = Math.min(t.duration / 2, 240);
  if (t.listened < needed) return;
  queue.push({ ...trackParams(t), timestamp: Math.floor(t.startedAt / 1000) });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
  flushQueue();
}

function init() {
  ctx.events.on('track', (s) => {
    if (current) maybeScrobble(current);
    current = { title: s.title, artist: s.artist, album: s.album, duration: s.duration, startedAt: Date.now(), listened: 0 };
    lastTickAt = Date.now();
    nowPlaying(current);
  });

  ctx.events.on('tick', (s) => {
    const now = Date.now();
    const delta = (now - lastTickAt) / 1000;
    lastTickAt = now;
    if (!current || !s.hasTrack || s.isAd || !s.playing) return;
    if (s.title !== current.title || s.artist !== current.artist) return;
    if (!current.duration && s.duration) current.duration = s.duration;
    if (delta > 0 && delta < 5) current.listened += delta; // nur echte Hörzeit zählen

    // Wiederholung desselben Titels: Position springt an den Anfang zurück
    if (current.duration && s.position < 3 && current.listened >= Math.min(current.duration / 2, 240)) {
      maybeScrobble(current);
      current = { ...current, startedAt: now, listened: 0 };
      nowPlaying(current);
    }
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
    if (!apiKey || !secret) throw new Error('Bitte API-Key und Shared Secret eintragen.');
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
    height: 560,
    resizable: false,
    minimizable: false,
    maximizable: false,
    parent: ctx.mainWindow && ctx.mainWindow.isVisible() ? ctx.mainWindow : undefined,
    title: 'Last.fm-Scrobbling',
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
  settingsWindow.loadFile(path.join(__dirname, '..', 'windows', 'lastfm', 'index.html'));
  settingsWindow.once('ready-to-show', () => settingsWindow.show());
  settingsWindow.on('closed', () => { settingsWindow = null; });
}

function menuLabel() {
  const c = settings.lastfm();
  if (!isConnected()) return 'Last.fm-Scrobbling einrichten …';
  return `Last.fm: ${c.user}${c.enabled ? '' : ' (pausiert)'}`;
}

module.exports = { init, openSettings, isActive, isConnected, setEnabled, menuLabel };
