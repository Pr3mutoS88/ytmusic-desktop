'use strict';

// Dauerhafte Einstellungen in ~/.config/YT Music Desktop/settings.json

const { app } = require('electron');
const fs = require('fs');
const path = require('path');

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

let data = structuredClone(DEFAULTS);

const file = () => path.join(app.getPath('userData'), 'settings.json');

function load() {
  try {
    const saved = JSON.parse(fs.readFileSync(file(), 'utf8'));
    data = { ...structuredClone(DEFAULTS), ...saved, lastfm: { ...DEFAULTS.lastfm, ...(saved.lastfm || {}) } };
  } catch {
    data = structuredClone(DEFAULTS);
  }
}

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}

function saveNow() {
  clearTimeout(saveTimer);
  try {
    fs.writeFileSync(file(), JSON.stringify(data, null, 2), { mode: 0o600 }); // enthält Last.fm-Schlüssel
  } catch { /* egal */ }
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
