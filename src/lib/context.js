'use strict';

// Gemeinsamer Laufzeit-Zustand aller Module.
// "events" verbindet die Module lose miteinander:
//   'menus-changed'          → Menüs neu aufbauen
//   'track'   (track)        → neuer Titel läuft
//   'tick'    (state)        → sekündlicher Player-Zustand (Titel, Position, Dauer, spielt?)

const { EventEmitter } = require('events');

const ctx = {
  mainWindow: null,
  loginWindow: null,
  miniWindow: null,
  tray: null,
  isQuitting: false,
  loggingOut: false,
  startHidden: process.argv.includes('--hidden'),
  events: new EventEmitter()
};

ctx.events.setMaxListeners(30);

ctx.refreshMenus = () => ctx.events.emit('menus-changed');

module.exports = ctx;
