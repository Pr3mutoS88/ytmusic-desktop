'use strict';

const { shell, nativeImage } = require('electron');
const fs = require('fs');
const { INTERNAL_HOSTS, ICON_PATH } = require('./constants');

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return ''; }
}

function isInternal(url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return false;
    return INTERNAL_HOSTS.some((re) => re.test(hostname));
  } catch {
    return false;
  }
}

function isGoogleAccountsUrl(url) {
  return hostOf(url) === 'accounts.google.com';
}

function openExternal(url) {
  try {
    const { protocol } = new URL(url);
    if (protocol === 'https:' || protocol === 'http:' || protocol === 'mailto:') {
      shell.openExternal(url);
    }
  } catch { /* ungültige URL ignorieren */ }
}

let cachedIcon;
function appIcon() {
  if (cachedIcon === undefined) {
    cachedIcon = fs.existsSync(ICON_PATH) ? nativeImage.createFromPath(ICON_PATH) : null;
  }
  return cachedIcon || undefined;
}

// Für eigene, lokale Fenster: niemals woanders hin navigieren, keine Pop-ups
function lockDown(wc) {
  wc.on('will-navigate', (event) => event.preventDefault());
  wc.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
}

module.exports = { hostOf, isInternal, isGoogleAccountsUrl, openExternal, appIcon, lockDown };
