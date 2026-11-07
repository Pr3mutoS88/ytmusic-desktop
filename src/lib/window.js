'use strict';

// Hauptfenster: Navigation, Offline-Seite, Zoom, Fensterposition

const { app, BrowserWindow, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const ctx = require('./context');
const settings = require('./settings');
const { HOME_URL, PARTITION, DARK_NATIVE_HOSTS } = require('./constants');
const { hostOf, isInternal, isGoogleAccountsUrl, openExternal, appIcon } = require('./util');

// login.js benötigt dieses Modul ebenfalls – deshalb erst bei Bedarf laden
const login = () => require('./login');

// ---------------------------------------------------------------------------
// Fensterposition
// ---------------------------------------------------------------------------
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
  let state;
  try {
    state = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return { width: 1280, height: 820 };
  }
  // Liegt die Position nicht mehr auf einem Bildschirm (Monitor abgesteckt) → zentrieren
  if (typeof state.x === 'number' && typeof state.y === 'number') {
    const visible = screen.getAllDisplays().some(({ workArea: a }) =>
      state.x + 100 > a.x && state.x < a.x + a.width - 100 &&
      state.y + 50 > a.y && state.y < a.y + a.height - 50);
    if (!visible) { delete state.x; delete state.y; }
  }
  return state;
}

function writeWindowState() {
  const w = ctx.mainWindow;
  if (!w || w.isDestroyed()) return;
  const state = { ...w.getNormalBounds(), maximized: w.isMaximized() };
  try { fs.writeFileSync(stateFile(), JSON.stringify(state)); } catch { /* egal */ }
}

let saveStateTimer = null;
function saveWindowState() {
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(writeWindowState, 500);
}

// ---------------------------------------------------------------------------
// Anzeigen / Ausblenden
// ---------------------------------------------------------------------------
function showWindow() {
  if (!ctx.mainWindow) return createWindow({ show: true });
  const w = ctx.mainWindow;
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
}

function toggleWindow() {
  const w = ctx.mainWindow;
  if (w && w.isVisible() && w.isFocused() && !w.isMinimized()) w.hide();
  else showWindow();
}

function isWindowInFront() {
  const w = ctx.mainWindow;
  return !!(w && w.isVisible() && w.isFocused() && !w.isMinimized());
}

// ---------------------------------------------------------------------------
// Seitenanpassungen
// ---------------------------------------------------------------------------

// Cookie-Zustimmung & Co. haben teils keinen eigenen Hintergrund
function fixLightPages(wc) {
  wc.on('dom-ready', () => {
    if (!DARK_NATIVE_HOSTS.has(hostOf(wc.getURL()))) {
      wc.insertCSS('html { background: #ffffff !important; color-scheme: light; }').catch(() => {});
    }
  });
}

// Offline: Hinweis statt schwarzem Fenster, automatisch neu laden
const OFFLINE_PAGE = 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>YT Music Desktop – offline</title>
<style>
  html,body{height:100%;margin:0;background:#030303;color:#eee;font-family:system-ui,sans-serif}
  body{display:flex;align-items:center;justify-content:center;text-align:center}
  h1{font-weight:500;font-size:22px;margin:0 0 8px}
  p{color:#aaa;margin:0 0 20px}
  button{background:#fff;color:#000;border:0;border-radius:18px;padding:9px 20px;font-size:14px;cursor:pointer}
</style></head><body><div>
  <h1>Keine Verbindung zu YouTube Music</h1>
  <p>Die App versucht es automatisch erneut, sobald du wieder online bist.</p>
  <button onclick="location.href='${HOME_URL}'">Jetzt erneut versuchen</button>
</div>
<script>
  addEventListener('online', () => { location.href = '${HOME_URL}'; });
  setInterval(() => { if (navigator.onLine) location.href = '${HOME_URL}'; }, 15000);
</script></body></html>`);

function attachOfflineHandling(wc) {
  wc.on('did-fail-load', (event, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 = abgebrochen, kein echter Fehler
    if (hostOf(url) !== 'music.youtube.com') return;
    wc.loadURL(OFFLINE_PAGE);
  });
}

function attachNavigationGuards(win) {
  const wc = win.webContents;
  fixLightPages(wc);

  // YouTube Music blockiert während der Wiedergabe das Verlassen der Seite –
  // das würde Beenden und Neuladen stumm verhindern
  wc.on('will-prevent-unload', (event) => event.preventDefault());

  // Google-Anmeldung immer ins Anmeldefenster umleiten
  const toLogin = (event, url) => {
    if (isGoogleAccountsUrl(url)) {
      event.preventDefault();
      login().openLoginWindow(url);
      return true;
    }
    return false;
  };

  wc.on('will-redirect', toLogin);
  wc.on('will-navigate', (event, url) => {
    if (toLogin(event, url)) return;
    if (!isInternal(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  wc.setWindowOpenHandler(({ url }) => {
    if (isGoogleAccountsUrl(url)) {
      login().openLoginWindow(url);
      return { action: 'deny' };
    }
    if (isInternal(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 900,
          height: 720,
          parent: ctx.mainWindow,
          autoHideMenuBar: true,
          icon: appIcon(),
          webPreferences: { partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true }
        }
      };
    }
    openExternal(url);
    return { action: 'deny' };
  });

  wc.on('did-create-window', (child) => attachNavigationGuards(child));
}

// ---------------------------------------------------------------------------
// Zoom
// ---------------------------------------------------------------------------
function setZoom(factor) {
  const f = Math.min(2, Math.max(0.5, Math.round(factor * 10) / 10));
  settings.set('zoomFactor', f);
  const w = ctx.mainWindow;
  if (w && !w.isDestroyed()) w.webContents.setZoomFactor(f);
}

function zoomBy(delta) {
  setZoom((settings.get('zoomFactor') || 1) + delta);
}

// ---------------------------------------------------------------------------
// Fenster erstellen
// ---------------------------------------------------------------------------
function createWindow({ show } = {}) {
  const state = loadWindowState();

  const w = new BrowserWindow({
    x: state.x,
    y: state.y,
    width: state.width || 1280,
    height: state.height || 820,
    minWidth: 400,
    minHeight: 500,
    title: 'YT Music Desktop',
    icon: appIcon(),
    backgroundColor: '#030303',
    show: false,
    autoHideMenuBar: true,
    skipTaskbar: !settings.get('showInTaskbar'), // Tray-Symbol reicht
    webPreferences: {
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false // Wiedergabe läuft auch im Hintergrund flüssig
    }
  });
  ctx.mainWindow = w;

  if (state.maximized) w.maximize();

  attachNavigationGuards(w);
  attachOfflineHandling(w.webContents);

  // Zoomstufe merken (auch Strg + Mausrad)
  w.webContents.on('did-finish-load', () => w.webContents.setZoomFactor(settings.get('zoomFactor') || 1));
  w.webContents.on('zoom-changed', (e, direction) => zoomBy(direction === 'in' ? 0.1 : -0.1));

  w.loadURL(HOME_URL);

  // Per Autostart (--hidden) gestartet: direkt im Tray bleiben
  w.once('ready-to-show', () => {
    if (show || !(ctx.startHidden && ctx.tray)) w.show();
  });

  ['resize', 'move'].forEach((ev) => w.on(ev, saveWindowState));

  // Unter Linux wird skipTaskbar beim Erstellen ignoriert – nach jedem Anzeigen setzen
  w.on('show', () => {
    const skip = !settings.get('showInTaskbar');
    w.setSkipTaskbar(skip);
    setTimeout(() => { if (!w.isDestroyed()) w.setSkipTaskbar(skip); }, 300);
  });

  // Ohne Taskleisten-Eintrag wäre ein minimiertes Fenster unauffindbar → in den Tray
  w.on('minimize', (e) => {
    if (!settings.get('showInTaskbar') && ctx.tray) {
      e.preventDefault();
      w.hide();
    }
  });

  // Schließen minimiert in den Tray, Musik läuft weiter
  w.on('close', (e) => {
    writeWindowState();
    if (!ctx.isQuitting && ctx.tray) {
      e.preventDefault();
      w.hide();
    }
  });

  w.on('closed', () => { ctx.mainWindow = null; });
  return w;
}

function setShowInTaskbar(enabled) {
  settings.set('showInTaskbar', enabled);
  const w = ctx.mainWindow;
  if (w && !w.isDestroyed()) w.setSkipTaskbar(!enabled);
  ctx.refreshMenus();
}

function goHome() {
  if (ctx.mainWindow) ctx.mainWindow.loadURL(HOME_URL);
}

module.exports = {
  createWindow, showWindow, toggleWindow, isWindowInFront, writeWindowState,
  fixLightPages, setZoom, zoomBy, goHome, setShowInTaskbar
};
