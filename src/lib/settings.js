'use strict';

// Dauerhafte Einstellungen in ~/.config/YT Music Desktop/settings.json
//
// - wird atomar und mit Sicherungskopie geschrieben (storage.js)
// - Last.fm-Secret und -Sitzungsschlüssel werden über den System-Schlüsselbund
//   (GNOME Keyring/KWallet via safeStorage) verschlüsselt, sofern verfügbar

const { app, safeStorage } = require('electron');
const path = require('path');
const { writeJson, readJson } = require('./storage');
const log = require('./log');

const DEFAULTS = {
  trackNotifications: true,
  pauseOnSuspend: true,
  showInTaskbar: false,
  zoomFactor: 1,
  wasLoggedIn: false,
  miniPlayerBounds: null,
  lastfm: {
    enabled: false,
    apiKey: '',
    apiSecret: '',
    sessionKey: '',
    user: ''
  }
};

const SECRET_FIELDS = ['apiSecret', 'sessionKey'];

let data = structuredClone(DEFAULTS);

const file = () => path.join(app.getPath('userData'), 'settings.json');

// ---------------------------------------------------------------------------
// Verschlüsselung der Geheimnisse
// ---------------------------------------------------------------------------
function canEncrypt() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    // "basic_text" ist unter Linux nur ein fester Schlüssel – kein echter Schutz
    const backend = typeof safeStorage.getSelectedStorageBackend === 'function'
      ? safeStorage.getSelectedStorageBackend() : 'unknown';
    return backend !== 'basic_text';
  } catch {
    return false;
  }
}

function encrypt(value) {
  if (!value || !canEncrypt()) return value;
  try { return { enc: safeStorage.encryptString(value).toString('base64') }; } catch { return value; }
}

function decrypt(value) {
  if (value && typeof value === 'object' && value.enc) {
    try { return safeStorage.decryptString(Buffer.from(value.enc, 'base64')); } catch (err) {
      log.warn('Last.fm-Schlüssel konnte nicht entschlüsselt werden', err.message);
      return '';
    }
  }
  return typeof value === 'string' ? value : '';
}

// ---------------------------------------------------------------------------
// Laden / Speichern
// ---------------------------------------------------------------------------
function load() {
  const saved = readJson(file(), {}) || {};
  const lf = { ...DEFAULTS.lastfm, ...(saved.lastfm || {}) };
  for (const k of SECRET_FIELDS) lf[k] = decrypt(lf[k]);
  data = { ...structuredClone(DEFAULTS), ...saved, lastfm: lf };
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}

function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const out = { ...data, lastfm: { ...data.lastfm } };
  for (const k of SECRET_FIELDS) out.lastfm[k] = encrypt(out.lastfm[k]);
  try {
    writeJson(file(), out);
  } catch (err) {
    log.error('Einstellungen konnten nicht gespeichert werden', err);
  }
}

function get(key) { return data[key]; }

function set(key, value) {
  data[key] = value;
  save();
}

function lastfm() { return data.lastfm; }

function setLastfm(patch) {
  data.lastfm = { ...data.lastfm, ...patch };
  save();
}

module.exports = { load, save, saveNow, get, set, lastfm, setLastfm };
