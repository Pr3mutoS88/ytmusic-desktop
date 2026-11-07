'use strict';

// Anwendungsmenü und Tray-Menü – werden bei jeder Einstellungsänderung neu gebaut

const { app, Menu, Tray, dialog, shell } = require('electron');
const log = require('./log');
const ctx = require('./context');
const settings = require('./settings');
const player = require('./player');
const win = require('./window');
const { login, logout } = require('./login');
const { importFromFirefox } = require('./firefox-import');
const notifications = require('./notifications');
const autostart = require('./autostart');
const power = require('./power');
const sleepTimer = require('./sleep-timer');
const mini = require('./miniplayer');
const lastfm = require('./lastfm');
const { COPYRIGHT } = require('./constants');
const { appIcon } = require('./util');

function quit() {
  ctx.isQuitting = true;
  app.quit();
}

function showAbout() {
  dialog.showMessageBox(ctx.mainWindow && !ctx.mainWindow.isDestroyed() ? ctx.mainWindow : undefined, {
    type: 'none',
    icon: appIcon()?.resize({ width: 96, height: 96 }),
    title: 'Über YT Music Desktop',
    message: `YT Music Desktop ${app.getVersion()}`,
    detail:
      'Desktop-Client für YouTube Music\n\n' +
      `${COPYRIGHT}\n` +
      'Veröffentlicht unter der MIT-Lizenz\n\n' +
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
    buttons: ['OK']
  });
}

// Einträge, die in beiden Menüs vorkommen
const playbackItems = () => [
  // Bewusst ohne Strg+Pfeil/Leertaste: die werden im Suchfeld gebraucht.
  // Medientasten funktionieren systemweit über MPRIS.
  { label: 'Play / Pause', accelerator: 'CmdOrCtrl+Shift+P', click: () => player.action('playPause') },
  { label: 'Nächster Titel', accelerator: 'CmdOrCtrl+Shift+N', click: () => player.action('next') },
  { label: 'Vorheriger Titel', accelerator: 'CmdOrCtrl+Shift+B', click: () => player.action('previous') }
];

const sleepItem = () => ({ label: sleepTimer.label(), submenu: sleepTimer.menuItems() });

const miniItem = () => ({
  label: 'Mini-Player', type: 'checkbox', accelerator: 'CmdOrCtrl+M',
  checked: mini.isOpen(), click: () => mini.toggle()
});

const lastfmItem = () => (lastfm.isConnected()
  ? {
      label: lastfm.menuLabel(),
      submenu: [
        { label: 'Scrobbling aktiv', type: 'checkbox', checked: lastfm.isActive(), click: (i) => lastfm.setEnabled(i.checked) },
        { label: 'Einstellungen …', click: lastfm.openSettings }
      ]
    }
  : { label: lastfm.menuLabel(), click: lastfm.openSettings });

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'Konto',
      submenu: [
        { label: 'Anmeldung aus Firefox übernehmen', click: importFromFirefox },
        { label: 'Bei Google anmelden …', click: login },
        { label: 'Abmelden (Sitzung löschen)', click: logout },
        { type: 'separator' },
        lastfmItem(),
        { type: 'separator' },
        { label: 'Startseite', accelerator: 'CmdOrCtrl+H', click: win.goHome },
        { type: 'separator' },
        { label: 'Beenden', accelerator: 'CmdOrCtrl+Q', click: quit }
      ]
    },
    { role: 'editMenu', label: 'Bearbeiten' },
    {
      label: 'Wiedergabe',
      submenu: [
        ...playbackItems(),
        { type: 'separator' },
        miniItem(),
        sleepItem()
      ]
    },
    {
      label: 'Einstellungen',
      submenu: [
        {
          label: 'Benachrichtigung bei Titelwechsel', type: 'checkbox',
          checked: settings.get('trackNotifications'), click: (i) => notifications.setEnabled(i.checked)
        },
        {
          label: 'Bei Standby pausieren', type: 'checkbox',
          checked: settings.get('pauseOnSuspend'), click: (i) => power.setEnabled(i.checked)
        },
        {
          label: 'Auch in der Taskleiste anzeigen', type: 'checkbox',
          checked: settings.get('showInTaskbar'), click: (i) => win.setShowInTaskbar(i.checked)
        },
        {
          label: 'Beim Anmelden automatisch starten (im Tray)', type: 'checkbox',
          checked: autostart.isEnabled(), click: (i) => autostart.setEnabled(i.checked)
        }
      ]
    },
    {
      label: 'Ansicht',
      submenu: [
        { label: 'Zurück', accelerator: 'Alt+Left', click: () => ctx.mainWindow?.webContents.navigationHistory.goBack() },
        { label: 'Vorwärts', accelerator: 'Alt+Right', click: () => ctx.mainWindow?.webContents.navigationHistory.goForward() },
        { role: 'reload', label: 'Neu laden' },
        { type: 'separator' },
        { label: 'Originalgröße', accelerator: 'CmdOrCtrl+0', click: () => win.setZoom(1) },
        { label: 'Vergrößern', accelerator: 'CmdOrCtrl+Plus', click: () => win.zoomBy(0.1) },
        { label: 'Verkleinern', accelerator: 'CmdOrCtrl+-', click: () => win.zoomBy(-0.1) },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Vollbild' },
        { role: 'toggleDevTools', label: 'Entwicklertools' }
      ]
    },
    {
      label: 'Hilfe',
      submenu: [
        { label: 'Protokoll öffnen', click: () => shell.openPath(log.file()) },
        { label: 'Einstellungsordner öffnen', click: () => shell.openPath(app.getPath('userData')) },
        { type: 'separator' },
        { label: `Über YT Music Desktop (Version ${app.getVersion()})`, click: showAbout }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function buildTrayMenu() {
  if (!ctx.tray) return;
  ctx.tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Fenster anzeigen / ausblenden', click: win.toggleWindow },
    miniItem(),
    { type: 'separator' },
    ...playbackItems().map(({ accelerator, ...item }) => item),
    { type: 'separator' },
    sleepItem(),
    {
      label: 'Benachrichtigung bei Titelwechsel', type: 'checkbox',
      checked: settings.get('trackNotifications'), click: (i) => notifications.setEnabled(i.checked)
    },
    lastfmItem(),
    { label: 'Anmeldung aus Firefox übernehmen', click: importFromFirefox },
    { type: 'separator' },
    { label: `Über … (Version ${app.getVersion()})`, click: showAbout },
    { label: 'Beenden', click: quit }
  ]));
}

function createTray() {
  const icon = appIcon();
  if (!icon) return;
  ctx.tray = new Tray(icon.resize({ width: 22, height: 22 }));
  ctx.tray.setToolTip(`YT Music Desktop ${app.getVersion()}`);
  ctx.tray.on('click', win.toggleWindow);
  buildTrayMenu();
}

// Mehrere Änderungen kurz hintereinander nur einmal neu bauen
let rebuildTimer = null;
function init() {
  ctx.events.on('menus-changed', () => {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => { buildAppMenu(); buildTrayMenu(); }, 50);
  });
}

module.exports = { init, buildAppMenu, createTray, quit };
