'use strict';

// Mini-Player: kleines, immer obenliegendes Fenster mit Cover, Titel,
// Fortschritt und Steuerung. Bekommt den Player-Zustand jede Sekunde per IPC.

const { BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const ctx = require('./context');
const settings = require('./settings');
const player = require('./player');
const { appIcon, lockDown } = require('./util');
const { t } = require('./i18n');

const WIDTH = 340;
const HEIGHT = 112;

function defaultBounds() {
  const { workArea: a } = screen.getPrimaryDisplay();
  return { x: a.x + a.width - WIDTH - 24, y: a.y + a.height - HEIGHT - 24, width: WIDTH, height: HEIGHT };
}

function savedBounds() {
  const b = settings.get('miniPlayerBounds');
  if (!b) return defaultBounds();
  const onScreen = screen.getAllDisplays().some(({ workArea: a }) =>
    b.x + 40 > a.x && b.x < a.x + a.width - 40 && b.y + 20 > a.y && b.y < a.y + a.height - 20);
  return onScreen ? { ...b, width: WIDTH, height: HEIGHT } : defaultBounds();
}

function send(state) {
  const w = ctx.miniWindow;
  if (w && !w.isDestroyed() && w.isVisible()) w.webContents.send('mini:state', state);
}

function open() {
  if (ctx.miniWindow && !ctx.miniWindow.isDestroyed()) {
    ctx.miniWindow.show();
    ctx.miniWindow.focus();
    ctx.refreshMenus();
    return;
  }

  const w = new BrowserWindow({
    ...savedBounds(),
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    // "Hilfsfenster": Docks wie Plank und Taskleisten zeigen solche Fenster nicht
    // als eigenes Programm an
    type: process.platform === 'linux' ? 'utility' : undefined,
    frame: false,
    transparent: false,
    backgroundColor: '#181818',
    title: t('mini.windowTitle'),
    icon: appIcon(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'windows', 'mini', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  ctx.miniWindow = w;
  lockDown(w.webContents);
  w.setAlwaysOnTop(true, 'floating');
  w.loadFile(path.join(__dirname, '..', 'windows', 'mini', 'index.html'));
  // Unter Linux wird skipTaskbar beim Erstellen ignoriert – nach jedem Anzeigen setzen
  w.on('show', () => {
    w.setSkipTaskbar(true);
    setTimeout(() => { if (!w.isDestroyed()) w.setSkipTaskbar(true); }, 300);
  });
  w.once('ready-to-show', () => {
    w.show();
    send(player.getState());
  });
  // Nach dem Neuladen (Sprachwechsel) sofort wieder den aktuellen Stand zeigen
  w.webContents.on('did-finish-load', () => send(player.getState()));

  // Position merken – 'moved' gibt es nur unter macOS/Windows, unter Linux
  // kommt 'move' bei jedem Pixel, darum kurz warten bis das Ziehen endet
  let moveTimer = null;
  const remember = () => {
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => { if (!w.isDestroyed()) settings.set('miniPlayerBounds', w.getBounds()); }, 400);
  };
  w.on('move', remember);
  w.on('moved', remember);
  w.on('closed', () => {
    if (ctx.miniWindow === w) ctx.miniWindow = null;
    ctx.refreshMenus();
  });
  ctx.refreshMenus();
}

function close() {
  const w = ctx.miniWindow;
  if (!w || w.isDestroyed()) return;
  w.hide();     // sofort weg vom Bildschirm und aus dem Dock
  w.destroy();  // und das Fenster vollständig beenden
}

function isOpen() {
  return !!(ctx.miniWindow && !ctx.miniWindow.isDestroyed() && ctx.miniWindow.isVisible());
}

function toggle() {
  if (isOpen()) close(); else open();
}

function init() {
  ctx.events.on('tick', send);

  ctx.events.on('language-changed', () => {
    const w = ctx.miniWindow;
    if (!w || w.isDestroyed()) return;
    w.setTitle(t('mini.windowTitle'));
    w.webContents.reload();
  });

  ipcMain.on('mini:action', (event, name) => {
    if (!ctx.miniWindow || event.sender !== ctx.miniWindow.webContents) return;
    switch (name) {
      case 'playPause':
      case 'next':
      case 'previous':
        player.action(name);
        break;
      case 'open':
        require('./window').showWindow();
        break;
      case 'close':
        close();
        break;
    }
  });

  ipcMain.on('mini:seek', (event, fraction) => {
    if (!ctx.miniWindow || event.sender !== ctx.miniWindow.webContents) return;
    const s = player.getState();
    const f = Number(fraction);
    if (s.duration && f >= 0 && f <= 1) player.seek(s.duration * f);
  });
}

module.exports = { init, open, close, toggle, isOpen };
