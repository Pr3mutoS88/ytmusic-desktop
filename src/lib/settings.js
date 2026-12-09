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
  language: 'auto', // 'auto' (Systemsprache), 'de' oder 'en'
  trackNotifications: true,
  pauseOnSuspend: true,
  audioOnly: true, // nur Ton, Videos werden nicht dekodiert
  lightMode: 'auto', // Modus für ältere Rechner: 'auto', 'on', 'off'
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
//
// Electron 45 verlangt die asynchrone safeStorage-Schnittstelle (die synchrone
// entfällt in Electron 46). Damit das Speichern trotzdem synchron bleiben kann
// (auch beim Beenden), wird zu jedem Geheimnis die fertig verschlüsselte Form
// vorgehalten und bei Änderungen im Hintergrund neu berechnet.
// ---------------------------------------------------------------------------
let encryptionReady = false;               // echte Verschlüsselung verfügbar?
const stored = { apiSecret: '', sessionKey: '' }; // so wie es auf die Platte kommt
const pending = new Set();                 // Felder, deren Verschlüsselung noch läuft

async function detectEncryption() {
  try {
    const available = typeof safeStorage.isAsyncEncryptionAvailable === 'function'
      ? await safeStorage.isAsyncEncryptionAvailable()
      : safeStorage.isEncryptionAvailable();
    if (!available) return false;
    // "basic_text" ist unter Linux nur ein fester Schlüssel – kein echter Schutz
    const backend = typeof safeStorage.getSelectedStorageBackend === 'function'
      ? safeStorage.getSelectedStorageBackend() : 'unknown';
    return backend !== 'basic_text';
  } catch {
    return false;
  }
}

async function encryptValue(plain) {
  const buf = typeof safeStorage.encryptStringAsync === 'function'
    ? await safeStorage.encryptStringAsync(plain)
    : safeStorage.encryptString(plain);
  return { enc: Buffer.from(buf).toString('base64') };
}

async function decryptValue(value) {
  if (!(value && typeof value === 'object' && value.enc)) return typeof value === 'string' ? value : '';
  try {
    const buf = Buffer.from(value.enc, 'base64');
    if (typeof safeStorage.decryptStringAsync === 'function') {
      const res = await safeStorage.decryptStringAsync(buf);
      return typeof res === 'string' ? res : (res && res.result) || '';
    }
    return safeStorage.decryptString(buf);
  } catch (err) {
    log.warn('Last.fm-Schlüssel konnte nicht entschlüsselt werden', err.message);
    return '';
  }
}

// Verschlüsselte Form eines Geheimnisses im Hintergrund aktualisieren
function refreshStored(field) {
  const plain = data.lastfm[field] || '';
  if (!plain || !encryptionReady) {
    stored[field] = plain; // leer, oder Verschlüsselung nicht verfügbar
    pending.delete(field);
    return;
  }
  pending.add(field);
  encryptValue(plain)
    .then((enc) => {
      if (data.lastfm[field] !== plain) return; // inzwischen erneut geändert
      stored[field] = enc;
      pending.delete(field);
      save();
    })
    .catch((err) => {
      log.warn('Verschlüsselung fehlgeschlagen, speichere unverschlüsselt', err.message);
      stored[field] = plain;
      pending.delete(field);
      save();
    });
}

// ---------------------------------------------------------------------------
// Laden / Speichern
// ---------------------------------------------------------------------------
async function load() {
  encryptionReady = await detectEncryption();
  const saved = readJson(file(), {}) || {};
  const lf = { ...DEFAULTS.lastfm, ...(saved.lastfm || {}) };
  for (const k of SECRET_FIELDS) {
    const raw = lf[k];
    lf[k] = await decryptValue(raw);
    stored[k] = raw && typeof raw === 'object' ? raw : lf[k];
  }
  data = { ...structuredClone(DEFAULTS), ...saved, lastfm: lf };
  // Bisher unverschlüsselt gespeicherte Geheimnisse jetzt verschlüsseln
  for (const k of SECRET_FIELDS) {
    if (typeof stored[k] === 'string' && stored[k]) refreshStored(k);
  }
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
  // Immer die vorgehaltene Plattenform schreiben: Läuft eine Verschlüsselung
  // noch, bleibt der bisherige Stand stehen – nie der neue Klartext. Nach
  // Abschluss speichert refreshStored() selbst erneut.
  for (const k of SECRET_FIELDS) out.lastfm[k] = stored[k];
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
  for (const k of SECRET_FIELDS) if (k in patch) refreshStored(k);
  save();
}

module.exports = { load, save, saveNow, get, set, lastfm, setLastfm };
