'use strict';

// Player: Steuerung der Weboberfläche und sekündliche Abfrage des Zustands.
//
// YouTube Music meldet den laufenden Titel über die Media-Session-Schnittstelle;
// Position und Dauer kommen vom <video>-Element. Daraus entstehen die Ereignisse
//   'tick'  – jede Sekunde der aktuelle Zustand
//   'track' – ein neuer Titel hat begonnen (keine Werbung)
// auf die Benachrichtigungen, Mini-Player, Sleep-Timer und Last.fm reagieren.

const ctx = require('./context');
const log = require('./log');

const POLL_MS = 1000;

const STATE_QUERY = `(() => {
  const ms = navigator.mediaSession;
  const m = ms && ms.metadata;
  const v = document.querySelector('video');
  const ad = !!document.querySelector('.ad-showing, .ytp-ad-player-overlay');
  if (!m || !m.title) return { hasTrack: false, playing: v ? !v.paused : false };
  const art = (m.artwork || []).slice().sort((a, b) =>
    (parseInt(b.sizes) || 0) - (parseInt(a.sizes) || 0))[0];
  return {
    hasTrack: true,
    title: m.title,
    artist: m.artist || '',
    album: m.album || '',
    art: art ? art.src : '',
    playing: v ? !v.paused : ms.playbackState === 'playing',
    position: v ? v.currentTime || 0 : 0,
    duration: v && isFinite(v.duration) ? v.duration : 0,
    isAd: ad
  };
})()`;

let state = { hasTrack: false, playing: false };
let lastTrackKey = null;
let timer = null;
let busy = false;

function getState() { return state; }

function trackKey(s) {
  return s && s.hasTrack ? `${s.title}\u0000${s.artist}` : null;
}

async function poll() {
  const w = ctx.mainWindow;
  if (busy || !w || w.isDestroyed()) return;
  busy = true;
  try {
    // Hängt die Seite, käme die Antwort nie – nach 3 s aufgeben, sonst blieben
    // alle weiteren Abfragen dauerhaft blockiert
    const s = await Promise.race([
      // false: die sekündliche Abfrage ist keine Nutzeraktion und darf der Seite
      // keine Rechte geben, die nur echte Klicks bekommen (z. B. Pop-ups)
      w.webContents.executeJavaScript(STATE_QUERY, false),
      new Promise((resolve) => setTimeout(() => resolve(null), 3000))
    ]);
    if (!s) return;
    state = s;
    ctx.events.emit('tick', s);

    const key = trackKey(s);
    if (key && !s.isAd && s.playing && key !== lastTrackKey) {
      const previous = lastTrackKey;
      lastTrackKey = key;
      ctx.events.emit('track', s, previous);
    }
  } catch {
    /* Seite lädt gerade */
  } finally {
    busy = false;
  }
}

function start() {
  if (!timer) timer = setInterval(poll, POLL_MS);
}

// ---------------------------------------------------------------------------
// Steuerung über die Buttons der Weboberfläche
// ---------------------------------------------------------------------------
// Pro Aktion eine Liste von Suchmustern, die STRENG NACHEINANDER geprüft werden.
// (Eine Komma-Liste in querySelector nähme den ersten Treffer auf der ganzen
// Seite – z. B. einen Karussell-Pfeil der Startseite statt "Nächster Titel".)
const SELECTORS = {
  playPause: [
    'ytmusic-player-bar #play-pause-button',
    '#play-pause-button'
  ],
  next: [
    'ytmusic-player-bar .next-button',
    'ytmusic-player-bar [aria-label*="Nächster"]',
    'ytmusic-player-bar [aria-label*="Next"]'
  ],
  previous: [
    'ytmusic-player-bar .previous-button',
    'ytmusic-player-bar [aria-label*="Vorheriger"]',
    'ytmusic-player-bar [aria-label*="Previous"]'
  ]
};

// Fallback, falls kein Knopf gefunden wird: die Media-Session-Aktion der Seite
// (dieselbe, die auch die Medientasten der Tastatur auslösen)
const MEDIA_ACTION = { next: 'nexttrack', previous: 'previoustrack' };
// Play/Pause ist ein Umschalter: welche Media-Session-Funktion ("play" oder
// "pause") passt, entscheidet das Skript anhand des <video>-Zustands.

function run(js) {
  const w = ctx.mainWindow;
  if (!w || w.isDestroyed()) return Promise.resolve();
  return w.webContents.executeJavaScript(js, true).catch(() => {});
}

// Erzeugt das Skript, das in der Seite die Aktion auslöst.
// Reihenfolge:
//   1. Media-Session-Funktion von YouTube Music (wie Medientasten/MPRIS)
//   2. Knopf in der Player-Leiste (bzw. dessen inneres <button>)
//   3. Play/Pause: direkt am <video>
// Gibt zurück, welcher Weg funktioniert hat: 'mediasession', 'button', 'video', 'none'.
function buildActionScript(name) {
  const selectors = JSON.stringify(SELECTORS[name] || []);
  const mediaAction = JSON.stringify(MEDIA_ACTION[name] || '');
  const fallback = name === 'playPause'
    ? "const v = document.querySelector('video'); if (v) { v.paused ? v.play() : v.pause(); return 'video'; }"
    : '';
  return `(() => {
    const handlers = window.__ytmdMediaActions;
    let act = ${mediaAction};
    if (${JSON.stringify(name)} === 'playPause') {
      const v = document.querySelector('video');
      act = v ? (v.paused ? 'play' : 'pause') : '';
    }
    if (act && handlers && typeof handlers[act] === 'function') {
      try { handlers[act]({ action: act }); return 'mediasession'; } catch (e) { /* weiter mit Knopf */ }
    }
    const usable = (el) => el && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
      && el.getClientRects().length > 0;
    for (const sel of ${selectors}) {
      const host = document.querySelector(sel);
      if (!usable(host)) continue;
      // Neuere Oberflächen reagieren nur auf das innere <button>
      const inner = host.querySelector && host.querySelector('button');
      (usable(inner) ? inner : host).click();
      return 'button';
    }
    ${fallback}
    return 'none';
  })()`;
}

async function action(name) {
  const result = await run(buildActionScript(name));
  log.info(`Player: ${name} → ${result}`);
  if (result === 'none') {
    log.warn(`Player: kein Weg für "${name}" gefunden`);
    if (MEDIA_ACTION[name]) sendMediaKey(name);
  }
  return result;
}

function sendMediaKey(name) {
  const w = ctx.mainWindow;
  if (!w || w.isDestroyed()) return;
  const keyCode = name === 'next' ? 'MediaNextTrack' : 'MediaPreviousTrack';
  try {
    w.webContents.sendInputEvent({ type: 'keyDown', keyCode });
    w.webContents.sendInputEvent({ type: 'keyUp', keyCode });
  } catch { /* egal */ }
}

// Pausieren in der Seite: erst über YouTube Musics eigene Funktion (hält die
// Oberfläche synchron), und falls das Video danach noch läuft, direkt anhalten
const PAUSE_IN_PAGE = `const __pause = () => {
    const v = document.querySelector('video');
    if (!v || v.paused) return;
    const h = window.__ytmdMediaActions && window.__ytmdMediaActions.pause;
    try { if (typeof h === 'function') h({ action: 'pause' }); } catch (e) {}
    setTimeout(() => { if (!v.paused) v.pause(); }, 300);
  };`;

function pause() {
  return run(`(() => { ${PAUSE_IN_PAGE} __pause(); })()`);
}

function seek(seconds) {
  return run(`(() => { const v = document.querySelector('video'); if (v) v.currentTime = ${Number(seconds) || 0}; })()`);
}

// Lautstärke über ~seconds Sekunden ausblenden, dann pausieren und
// die ursprüngliche Lautstärke wiederherstellen
function fadeOutAndPause(seconds = 8) {
  return run(`new Promise((done) => {
    ${PAUSE_IN_PAGE}
    const v = document.querySelector('video');
    if (!v || v.paused) return done();
    const start = v.volume, steps = ${Math.round(seconds * 10)};
    let i = 0;
    const t = setInterval(() => {
      i++;
      v.volume = Math.max(0, start * (1 - i / steps));
      if (i >= steps) {
        clearInterval(t);
        __pause();
        setTimeout(() => { v.volume = start; done(); }, 500);
      }
    }, 100);
  })`);
}

module.exports = { start, getState, action, pause, seek, fadeOutAndPause, buildActionScript };
