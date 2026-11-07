'use strict';

// Sleep-Timer: pausiert nach Ablauf (mit sanftem Ausblenden) oder am Ende
// des aktuellen Titels.

const ctx = require('./context');
const player = require('./player');
const { notify } = require('./notifications');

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
  if (endOfTrack) return 'Sleep-Timer: Ende des Titels';
  if (endsAt) return `Sleep-Timer: noch ${remainingMinutes()} min`;
  return 'Sleep-Timer';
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
  notify({ title: 'Sleep-Timer', body: 'Wiedergabe pausiert. Gute Nacht! 🌙', duration: 5000 });
}

function startMinutes(minutes) {
  clear();
  endsAt = Date.now() + minutes * 60000;
  minutesChosen = minutes;
  // Das Ausblenden beginnt FADE_SECONDS vor Ablauf, damit pünktlich Ruhe ist
  timer = setTimeout(fire, Math.max(0, minutes * 60000 - FADE_SECONDS * 1000));
  menuTimer = setInterval(() => ctx.refreshMenus(), 60000); // Restzeit im Menü aktualisieren
  ctx.refreshMenus();
  notify({ title: 'Sleep-Timer', body: `Die Musik pausiert in ${minutes} Minuten.` });
}

function startEndOfTrack() {
  clear();
  endOfTrack = true;
  ctx.refreshMenus();
  notify({ title: 'Sleep-Timer', body: 'Die Musik pausiert nach dem aktuellen Titel.' });
}

function cancel() {
  const was = isActive();
  clear();
  ctx.refreshMenus();
  if (was) notify({ title: 'Sleep-Timer', body: 'Sleep-Timer ausgeschaltet.' });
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
      notify({ title: 'Sleep-Timer', body: 'Wiedergabe pausiert. Gute Nacht! 🌙', duration: 5000 });
    }
  });
}

function menuItems() {
  const opt = (minutes) => ({
    label: `${minutes} Minuten`,
    type: 'checkbox',
    checked: minutesChosen === minutes,
    click: () => startMinutes(minutes)
  });
  return [
    opt(15), opt(30), opt(45), opt(60), opt(90),
    { label: 'Ende des aktuellen Titels', type: 'checkbox', checked: endOfTrack, click: startEndOfTrack },
    { type: 'separator' },
    { label: 'Ausschalten', enabled: isActive(), click: cancel }
  ];
}

module.exports = { init, label, menuItems, isActive };
