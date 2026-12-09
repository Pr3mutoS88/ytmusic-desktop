'use strict';

/*
 * YT Music Desktop – Desktop-Client für YouTube Music
 * Copyright (c) 2026 Maximilian Baumbach
 *
 * Einstiegspunkt. Die eigentliche Logik liegt in src/lib/:
 *   constants      URLs, User-Agents, Copyright
 *   context        gemeinsamer Zustand + Ereignisse zwischen den Modulen
 *   settings       dauerhafte Einstellungen
 *   session        Browser-Sitzung (User-Agent, Berechtigungen)
 *   window         Hauptfenster, Navigation, Offline-Seite, Zoom
 *   login          Anmeldefenster, Abmelden
 *   firefox-import Anmeldung aus Firefox übernehmen
 *   session-watch  Warnung, wenn Google die App abmeldet
 *   player         Steuerung + sekündlicher Player-Zustand
 *   notifications  Benachrichtigung bei Titelwechsel
 *   miniplayer     Mini-Player-Fenster
 *   sleep-timer    Sleep-Timer
 *   power          Pause bei Standby
 *   lastfm         Last.fm-Scrobbling
 *   autostart      Start beim Anmelden
 *   menu           Anwendungs- und Tray-Menü
 */

const { app, nativeTheme } = require('electron');
const ctx = require('./lib/context');
const log = require('./lib/log');
const { CHROME_UA } = require('./lib/constants');

// Unerwartete Fehler protokollieren statt die App mit einem Fehlerdialog
// abzuschießen – die Musik läuft weiter, die Ursache steht im Protokoll.
process.on('uncaughtException', (err) => log.error('Unerwarteter Fehler', err));
process.on('unhandledRejection', (reason) => log.error('Unbehandeltes Promise', reason));

app.userAgentFallback = CHROME_UA;

// Das Fenster meldet sich unter der Fensterklasse "YT Music Desktop" (aus dem
// Produktnamen). Der Starter (.desktop) trägt dieselbe StartupWMClass, damit
// Docks wie Plank und die Cinnamon-Leiste Fenster und Starter zusammenführen.
if (process.platform === 'linux') {
  try { app.setDesktopName('ytmusic-desktop.desktop'); } catch { /* ältere Electron-Version */ }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Grafikbeschleunigung muss vor dem Start feststehen (ältere Hardware)
  const performance = require('./lib/performance');
  performance.applyEarly();

  const settings = require('./lib/settings');
  const { configureSession } = require('./lib/session');
  const win = require('./lib/window');
  const menu = require('./lib/menu');
  const player = require('./lib/player');
  const notifications = require('./lib/notifications');
  const mini = require('./lib/miniplayer');
  const sleepTimer = require('./lib/sleep-timer');
  const power = require('./lib/power');
  const lastfm = require('./lib/lastfm');
  const sessionWatch = require('./lib/session-watch');

  app.on('second-instance', win.showWindow);

  app.on('child-process-gone', (event, details) => {
    if (details.reason !== 'clean-exit') log.warn('Hilfsprozess beendet', details);
  });

  app.whenReady().then(async () => {
    log.info(`Start YT Music Desktop ${app.getVersion()} (Electron ${process.versions.electron})`);
    nativeTheme.themeSource = 'light'; // Cookie-/Login-Seiten hell; YT Music bleibt dunkel
    await settings.load();
    const i18n = require('./lib/i18n');
    i18n.init(settings.get('language'));
    i18n.registerIpc();
    configureSession();

    menu.init();
    notifications.init();
    mini.init();
    sleepTimer.init();
    power.init();
    lastfm.init();
    performance.init();

    menu.buildAppMenu();
    menu.createTray();
    win.createWindow();
    player.start();
    sessionWatch.init();

    app.on('activate', win.showWindow);
  });

  app.on('before-quit', () => {
    ctx.isQuitting = true;
    win.writeWindowState();
    settings.saveNow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
