'use strict';

// Sleep-Timer: pausiert nach Ablauf (mit sanftem Ausblenden) oder am Ende
// des aktuellen Titels.

const ctx = require('./context');
const player = require('./player');
const { notify } = require('./notifications');
const { t } = require('./i18n');

const FADE_SECONDS = 10;

let endsAt = null;        // Zeitpunkt in ms, oder null
let minutesChosen = 0;    // gewählte Dauer (für das Häkchen im Menü)
let endOfTrack = false;   // "Ende des Titels"-Modus
let timer = null;
let menuTimer = null;

function isActive() { return endsAt !== null || endOfTrack; }

function remainingMinutes() {
  return endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 60000)) : 0;
}

function label() {
  if (endOfTrack) return t('sleep.labelEndOfTrack');
  if (endsAt) return t('sleep.labelRemaining', { minutes: remainingMinutes() });
  return t('sleep.label');
}

function clear() {
  clearTimeout(timer);
  clearInterval(menuTimer);
  timer = null;
  menuTimer = null;
  endsAt = null;
  minutesChosen = 0;
  endOfTrack = false;
}

async function fire(fadeSeconds = FADE_SECONDS) {
  clear();
  ctx.refreshMenus();
  await player.fadeOutAndPause(fadeSeconds);
  notify({ title: t('sleep.label'), body: t('sleep.paused'), duration: 5000 });
}

function startMinutes(minutes) {
  clear();
  endsAt = Date.now() + minutes * 60000;
  minutesChosen = minutes;
  // Das Ausblenden beginnt FADE_SECONDS vor Ablauf, damit pünktlich Ruhe ist
  timer = setTimeout(fire, Math.max(0, minutes * 60000 - FADE_SECONDS * 1000));
  menuTimer = setInterval(() => ctx.refreshMenus(), 60000); // Restzeit im Menü aktualisieren
  ctx.refreshMenus();
  notify({ title: t('sleep.label'), body: t('sleep.startedMinutes', { minutes }) });
}

function startEndOfTrack() {
  clear();
  endOfTrack = true;
  ctx.refreshMenus();
  notify({ title: t('sleep.label'), body: t('sleep.startedEndOfTrack') });
}

function cancel() {
  const was = isActive();
  clear();
  ctx.refreshMenus();
  if (was) notify({ title: t('sleep.label'), body: t('sleep.cancelled') });
}

function init() {
  // "Ende des Titels": in den letzten Sekunden ausblenden, sonst beim Titelwechsel stoppen
  ctx.events.on('tick', (s) => {
    if (!endOfTrack || !s.playing || !s.duration || s.isAd) return;
    if (s.duration - s.position <= 3) fire(2.5);
  });
  ctx.events.on('track', () => {
    if (endOfTrack) {
      clear();
      ctx.refreshMenus();
      player.pause();
      notify({ title: t('sleep.label'), body: t('sleep.paused'), duration: 5000 });
    }
  });
}

function menuItems() {
  const opt = (minutes) => ({
    label: t('sleep.minutes', { minutes }),
    type: 'checkbox',
    checked: minutesChosen === minutes,
    click: () => startMinutes(minutes)
  });
  return [
    opt(15), opt(30), opt(45), opt(60), opt(90),
    { label: t('sleep.endOfTrack'), type: 'checkbox', checked: endOfTrack, click: startEndOfTrack },
    { type: 'separator' },
    { label: t('sleep.off'), enabled: isActive(), click: cancel }
  ];
}

module.exports = { init, label, menuItems, isActive };
