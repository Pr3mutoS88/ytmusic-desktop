'use strict';

// Anmeldung in eigenem Fenster (Firefox-Kennung) und Abmelden

const { BrowserWindow } = require('electron');
const path = require('path');
const ctx = require('./context');
const settings = require('./settings');
const { getSession } = require('./session');
const { LOGIN_URL, PARTITION, FIREFOX_UA } = require('./constants');
const { isInternal, isGoogleAccountsUrl, openExternal, appIcon } = require('./util');
const { showWindow, goHome, fixLightPages } = require('./window');
const { offerFirefoxImport } = require('./firefox-import');
const { t } = require('./i18n');

function isLoginFinished(url) {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname === 'music.youtube.com') return true;
    if (hostname === 'www.youtube.com' && !pathname.startsWith('/signin')) return true;
  } catch { /* ignorieren */ }
  return false;
}

function closeLoginWindow() {
  if (ctx.loginWindow && !ctx.loginWindow.isDestroyed()) ctx.loginWindow.destroy();
  ctx.loginWindow = null;
}

function finishLogin() {
  closeLoginWindow();
  settings.set('wasLoggedIn', true);
  showWindow();
  goHome();
}

function openLoginWindow(url = LOGIN_URL) {
  if (ctx.loginWindow && !ctx.loginWindow.isDestroyed()) {
    ctx.loginWindow.loadURL(url, { userAgent: FIREFOX_UA });
    ctx.loginWindow.focus();
    return;
  }

  const win = new BrowserWindow({
    width: 520,
    height: 760,
    parent: ctx.mainWindow || undefined,
    title: t('login.windowTitle'),
    icon: appIcon(),
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    webPreferences: {
      partition: PARTITION,
      preload: path.join(__dirname, '..', 'login-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  ctx.loginWindow = win;

  const wc = win.webContents;
  wc.setUserAgent(FIREFOX_UA);
  fixLightPages(wc);

  const check = (event, target) => {
    if (isLoginFinished(target)) {
      if (event && event.preventDefault) event.preventDefault();
      setImmediate(finishLogin);
    }
  };
  wc.on('will-redirect', check);
  wc.on('will-navigate', (event, target) => {
    if (isLoginFinished(target)) return check(event, target);
    if (!isInternal(target)) {
      event.preventDefault();
      openExternal(target);
    }
  });
  wc.on('did-navigate', (event, target) => {
    check(null, target);
    if (isGoogleAccountsUrl(target) && /\/signin\/rejected/.test(target)) {
      closeLoginWindow();
      offerFirefoxImport();
    }
  });

  wc.setWindowOpenHandler(({ url: target }) => {
    if (isGoogleAccountsUrl(target)) wc.loadURL(target, { userAgent: FIREFOX_UA });
    else openExternal(target);
    return { action: 'deny' };
  });

  win.on('closed', () => { if (ctx.loginWindow === win) ctx.loginWindow = null; });
  win.loadURL(url, { userAgent: FIREFOX_UA });
}

function login() {
  showWindow();
  openLoginWindow();
}

async function logout() {
  ctx.loggingOut = true; // keine Abmelde-Warnung bei gewolltem Abmelden
  closeLoginWindow();
  try {
    const ses = getSession();
    await ses.clearStorageData();
    await ses.clearCache();
    settings.set('wasLoggedIn', false);
  } finally {
    setTimeout(() => { ctx.loggingOut = false; }, 3000);
  }
  goHome();
}

module.exports = { openLoginWindow, login, logout };
