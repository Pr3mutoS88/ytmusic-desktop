'use strict';

// Pause bei Standby/Ruhezustand (und Bildschirmsperre, wo das System sie meldet),
// damit die Musik nach dem Aufwachen nicht plötzlich weiterläuft.

const { powerMonitor } = require('electron');
const ctx = require('./context');
const settings = require('./settings');
const player = require('./player');

function pauseIfEnabled() {
  if (settings.get('pauseOnSuspend')) player.pause();
}

function init() {
  powerMonitor.on('suspend', pauseIfEnabled);
  powerMonitor.on('lock-screen', pauseIfEnabled);
}

function setEnabled(enabled) {
  settings.set('pauseOnSuspend', enabled);
  ctx.refreshMenus();
}

module.exports = { init, setEnabled };
