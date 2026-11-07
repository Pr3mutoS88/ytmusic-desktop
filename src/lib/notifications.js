'use strict';

// Kurze Benachrichtigung mit Titel, Interpret und Cover bei jedem Titelwechsel –
// nur wenn das Hauptfenster nicht im Vordergrund ist.

const { Notification, nativeImage } = require('electron');
const ctx = require('./context');
const settings = require('./settings');
const { getSession } = require('./session');
const { appIcon } = require('./util');

const DURATION_MS = 4000;
let current = null;

async function fetchCover(url, size = 128) {
  if (!url) return undefined;
  try {
    const res = await getSession().fetch(url);
    if (!res.ok) return undefined;
    const img = nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer()));
    return img.isEmpty() ? undefined : img.resize({ width: size, height: size });
  } catch {
    return undefined;
  }
}

// Allgemeine kurze Benachrichtigung (auch für Sleep-Timer & Abmelde-Warnung)
function notify({ title, body, icon, onClick, duration = DURATION_MS, urgency = 'low' }) {
  if (!Notification.isSupported()) return null;
  const n = new Notification({ title, body, icon: icon || appIcon(), silent: true, urgency });
  if (onClick) n.on('click', onClick);
  n.show();
  if (duration) setTimeout(() => { try { n.close(); } catch { /* bereits weg */ } }, duration);
  return n;
}

async function showTrack(track) {
  const { showWindow, isWindowInFront } = require('./window');
  if (!settings.get('trackNotifications') || isWindowInFront()) return;
  if (ctx.miniWindow && ctx.miniWindow.isVisible()) return; // Mini-Player zeigt den Titel bereits

  if (current) { try { current.close(); } catch { /* egal */ } }
  current = notify({
    title: track.title,
    body: [track.artist, track.album].filter(Boolean).join(' – '),
    icon: await fetchCover(track.art),
    onClick: showWindow
  });
}

function init() {
  ctx.events.on('track', (track) => {
    if (ctx.tray) ctx.tray.setToolTip(`${track.title}${track.artist ? ' – ' + track.artist : ''}`);
    showTrack(track);
  });
}

function setEnabled(enabled) {
  settings.set('trackNotifications', enabled);
  ctx.refreshMenus();
}

module.exports = { init, notify, setEnabled, fetchCover };
