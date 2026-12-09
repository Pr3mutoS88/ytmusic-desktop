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
const performance = require('./performance');
const { COPYRIGHT } = require('./constants');
const { appIcon } = require('./util');
const i18n = require('./i18n');
const { t } = i18n;

function quit() {
  ctx.isQuitting = true;
  app.quit();
}

function aboutParent() {
  return ctx.mainWindow && !ctx.mainWindow.isDestroyed() && ctx.mainWindow.isVisible() ? ctx.mainWindow : undefined;
}

function showAbout() {
  dialog.showMessageBox(aboutParent(), {
    type: 'none',
    icon: appIcon()?.resize({ width: 96, height: 96 }),
    title: t('about.title'),
    message: `YT Music Desktop ${app.getVersion()}`,
    detail:
      `${t('about.tagline')}\n\n` +
      `${COPYRIGHT}\n\n` +
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
    buttons: [t('common.ok')]
  });
}

// Einträge, die in beiden Menüs vorkommen
const playbackItems = () => [
  // Bewusst ohne Strg+Pfeil/Leertaste: die werden im Suchfeld gebraucht.
  // Medientasten funktionieren systemweit über MPRIS.
  { label: t('menu.playPause'), accelerator: 'CmdOrCtrl+Shift+P', click: () => player.action('playPause') },
  { label: t('menu.next'), accelerator: 'CmdOrCtrl+Shift+N', click: () => player.action('next') },
  { label: t('menu.previous'), accelerator: 'CmdOrCtrl+Shift+B', click: () => player.action('previous') }
];

const sleepItem = () => ({ label: sleepTimer.label(), submenu: sleepTimer.menuItems() });

const miniItem = () => ({
  label: t('menu.miniPlayer'), type: 'checkbox', accelerator: 'CmdOrCtrl+M',
  checked: mini.isOpen(), click: () => mini.toggle()
});

const lastfmItem = () => (lastfm.isConnected()
  ? {
      label: lastfm.menuLabel(),
      submenu: [
        { label: t('lastfm.active'), type: 'checkbox', checked: lastfm.isActive(), click: (i) => lastfm.setEnabled(i.checked) },
        { label: t('lastfm.settings'), click: lastfm.openSettings }
      ]
    }
  : { label: lastfm.menuLabel(), click: lastfm.openSettings });

// Sprache: Systemsprache, Deutsch oder Englisch – wirkt sofort
function setLanguage(value) {
  settings.set('language', value);
  i18n.init(value);
  ctx.events.emit('language-changed');
  ctx.refreshMenus();
}

// Leistung: Modus für ältere Rechner und Grafikbeschleunigung
const performanceItem = () => {
  const chosen = performance.lightChoice();
  const option = (value, label) => ({ label, type: 'radio', checked: chosen === value, click: () => performance.setLightMode(value) });
  const detected = t(performance.isOlderHardware() ? 'perf.detectedOn' : 'perf.detectedOff');
  return {
    label: t('perf.menu'),
    submenu: [
      { label: t('perf.lightMode'), enabled: false },
      option('auto', t('perf.auto', { state: detected })),
      option('on', t('perf.on')),
      option('off', t('perf.off')),
      { type: 'separator' },
      {
        label: performance.gpuAutoOff() ? t('perf.gpuAutoOff') : t('perf.gpu'),
        type: 'checkbox',
        checked: performance.gpuEnabled(),
        click: (i) => performance.setGpuEnabled(i.checked)
      }
    ]
  };
};

const languageItem = () => {
  const chosen = i18n.getChoice();
  const option = (value, label) => ({ label, type: 'radio', checked: chosen === value, click: () => setLanguage(value) });
  return {
    label: t('menu.language'),
    submenu: [
      // Ohne Trennlinie: Radio-Einträge bilden nur zusammenhängend eine Gruppe
      option('auto', t('menu.languageAuto', { lang: t('lang.' + i18n.systemLanguage()) })),
      option('de', t('lang.de')),
      option('en', t('lang.en'))
    ]
  };
};

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: t('menu.account'),
      submenu: [
        { label: t('menu.importFirefox'), click: importFromFirefox },
        { label: t('menu.googleLogin'), click: login },
        { label: t('menu.logout'), click: logout },
        { type: 'separator' },
        lastfmItem(),
        { type: 'separator' },
        { label: t('menu.home'), accelerator: 'CmdOrCtrl+H', click: win.goHome },
        { type: 'separator' },
        { label: t('menu.quit'), accelerator: 'CmdOrCtrl+Q', click: quit }
      ]
    },
    {
      label: t('menu.edit'),
      submenu: [
        { role: 'undo', label: t('menu.undo') },
        { role: 'redo', label: t('menu.redo') },
        { type: 'separator' },
        { role: 'cut', label: t('menu.cut') },
        { role: 'copy', label: t('menu.copy') },
        { role: 'paste', label: t('menu.paste') },
        { role: 'selectAll', label: t('menu.selectAll') }
      ]
    },
    {
      label: t('menu.playback'),
      submenu: [
        ...playbackItems(),
        { type: 'separator' },
        miniItem(),
        sleepItem()
      ]
    },
    {
      label: t('menu.settings'),
      submenu: [
        {
          label: t('menu.trackNotifications'), type: 'checkbox',
          checked: settings.get('trackNotifications'), click: (i) => notifications.setEnabled(i.checked)
        },
        {
          label: t('menu.audioOnly'), type: 'checkbox',
          checked: performance.isAudioOnly(), click: (i) => performance.setAudioOnly(i.checked)
        },
        {
          label: t('menu.pauseOnSuspend'), type: 'checkbox',
          checked: settings.get('pauseOnSuspend'), click: (i) => power.setEnabled(i.checked)
        },
        {
          label: t('menu.showInTaskbar'), type: 'checkbox',
          checked: settings.get('showInTaskbar'), click: (i) => win.setShowInTaskbar(i.checked)
        },
        {
          label: t('menu.autostart'), type: 'checkbox',
          checked: autostart.isEnabled(), click: (i) => autostart.setEnabled(i.checked)
        },
        { type: 'separator' },
        performanceItem(),
        languageItem()
      ]
    },
    {
      label: t('menu.view'),
      submenu: [
        { label: t('menu.back'), accelerator: 'Alt+Left', click: () => ctx.mainWindow?.webContents.navigationHistory.goBack() },
        { label: t('menu.forward'), accelerator: 'Alt+Right', click: () => ctx.mainWindow?.webContents.navigationHistory.goForward() },
        { role: 'reload', label: t('menu.reload') },
        { type: 'separator' },
        { label: t('menu.zoomReset'), accelerator: 'CmdOrCtrl+0', click: () => win.setZoom(1) },
        { label: t('menu.zoomIn'), accelerator: 'CmdOrCtrl+Plus', click: () => win.zoomBy(0.1) },
        { label: t('menu.zoomOut'), accelerator: 'CmdOrCtrl+-', click: () => win.zoomBy(-0.1) },
        { type: 'separator' },
        { role: 'togglefullscreen', label: t('menu.fullscreen') },
        { role: 'toggleDevTools', label: t('menu.devTools') }
      ]
    },
    {
      label: t('menu.help'),
      submenu: [
        { label: t('menu.openLog'), click: () => shell.openPath(log.file()) },
        { label: t('menu.openSettingsFolder'), click: () => shell.openPath(app.getPath('userData')) },
        { type: 'separator' },
        { label: t('menu.about', { version: app.getVersion() }), click: showAbout }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function buildTrayMenu() {
  if (!ctx.tray) return;
  ctx.tray.setContextMenu(Menu.buildFromTemplate([
    { label: t('menu.toggleWindow'), click: win.toggleWindow },
    miniItem(),
    { type: 'separator' },
    ...playbackItems().map(({ accelerator, ...item }) => item),
    { type: 'separator' },
    sleepItem(),
    {
      label: t('menu.trackNotifications'), type: 'checkbox',
      checked: settings.get('trackNotifications'), click: (i) => notifications.setEnabled(i.checked)
    },
    lastfmItem(),
    { label: t('menu.importFirefox'), click: importFromFirefox },
    { type: 'separator' },
    { label: t('menu.aboutShort', { version: app.getVersion() }), click: showAbout },
    { label: t('menu.quit'), click: quit }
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

module.exports = { init, buildAppMenu, createTray, quit, setLanguage };
