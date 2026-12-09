'use strict';

// Läuft im Hauptfenster, bevor YouTube Music seine eigenen Skripte startet.
//
// YouTube Music meldet für "Nächster/Vorheriger Titel" Funktionen bei der
// Media-Session-Schnittstelle an – dieselben, die Medientasten und das
// Sound-Applet des Desktops (MPRIS) aufrufen. Hier werden sie mitgeschrieben,
// damit Mini-Player, Tray und Tastenkürzel genau diese Funktionen nutzen können,
// statt Knöpfe in der Oberfläche zu suchen.

const { contextBridge, ipcRenderer, webFrame } = require('electron');

function captureMediaActions() {
  const ms = navigator.mediaSession;
  if (!ms || window.__ytmdMediaActions) return;
  const store = Object.create(null);
  Object.defineProperty(window, '__ytmdMediaActions', { value: store });
  const original = ms.setActionHandler.bind(ms);
  Object.defineProperty(ms, 'setActionHandler', {
    configurable: true,
    writable: true,
    value: function setActionHandler(action, handler) {
      store[action] = typeof handler === 'function' ? handler : null;
      return original(action, handler);
    }
  });
}

// Modus für ältere Rechner: nur H.264 bis 720p/30 fps als abspielbar melden.
// AV1 und VP9 in Full HD überfordern ältere Prozessoren – die Wiedergabe puffert
// und bleibt stehen. Tonformate (Opus, AAC) bleiben unverändert.
function preferLightVideo() {
  if (window.__ytmdLightVideo) return;
  Object.defineProperty(window, '__ytmdLightVideo', { value: true });
  const heavy = (type) => {
    const t = String(type || '').toLowerCase();
    if (/av01|vp0?9|hev1|hvc1/.test(t)) return true;
    const h = /height=(\d+)/.exec(t);
    if (h && Number(h[1]) > 720) return true;
    const f = /framerate=(\d+)/.exec(t);
    return !!(f && Number(f[1]) > 30);
  };
  for (const MS of [window.MediaSource, window.ManagedMediaSource]) {
    if (!MS || typeof MS.isTypeSupported !== 'function') continue;
    const original = MS.isTypeSupported.bind(MS);
    MS.isTypeSupported = function isTypeSupported(type) { return heavy(type) ? false : original(type); };
  }
  const canPlay = HTMLMediaElement.prototype.canPlayType;
  HTMLMediaElement.prototype.canPlayType = function canPlayType(type) {
    return heavy(type) ? '' : canPlay.call(this, type);
  };
  const mc = navigator.mediaCapabilities;
  if (mc && typeof mc.decodingInfo === 'function') {
    const decodingInfo = mc.decodingInfo.bind(mc);
    mc.decodingInfo = function (config) {
      const v = config && config.video;
      if (v && (heavy(v.contentType) || v.height > 720 || v.framerate > 30)) {
        return Promise.resolve({ supported: false, smooth: false, powerEfficient: false });
      }
      return decodingInfo(config);
    };
  }
}

// Nur Ton: YouTube Music schickt bei Musikvideos weiter Bild und Ton. Der
// Videoteil wird hier angenommen und sofort verworfen, statt ihn zu
// dekodieren – das spart fast die ganze Rechenleistung. Damit kaum Daten
// fließen, wird die kleinste Videoqualität (144p) angefordert. Der Player
// bekommt als "gepufferten Bereich" den des Tons, damit er normal weiterläuft.
// Statt des (leeren) Videos zeigt der Player das Titelbild.
function audioOnlyMode() {
  if (window.__ytmdAudioOnly) return;
  Object.defineProperty(window, '__ytmdAudioOnly', { value: true });
  const audioOf = new WeakMap();
  const emptyRanges = () => document.createElement('audio').buffered;
  const smallestQuality = () => {
    try {
      const p = document.querySelector('#movie_player');
      if (p && typeof p.setPlaybackQualityRange === 'function') p.setPlaybackQualityRange('tiny', 'tiny');
    } catch { /* Player noch nicht bereit */ }
  };
  const original = MediaSource.prototype.addSourceBuffer;
  MediaSource.prototype.addSourceBuffer = function addSourceBuffer(mime) {
    if (!/^video\//i.test(String(mime))) {
      const sb = original.call(this, mime);
      audioOf.set(this, sb);
      return sb;
    }
    smallestQuality();
    const ms = this;
    const events = new EventTarget();
    let updating = false;
    const stub = {
      mode: 'segments', timestampOffset: 0, appendWindowStart: 0, appendWindowEnd: Infinity,
      onupdatestart: null, onupdate: null, onupdateend: null, onerror: null, onabort: null,
      get updating() { return updating; },
      get buffered() { const a = audioOf.get(ms); return a ? a.buffered : emptyRanges(); },
      get audioTracks() { return []; }, get videoTracks() { return []; }, get textTracks() { return []; },
      appendBuffer() { finish(); },
      remove() { finish(); },
      abort() { updating = false; },
      changeType() {},
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
      dispatchEvent: events.dispatchEvent.bind(events)
    };
    function fire(name) {
      const e = new Event(name);
      events.dispatchEvent(e);
      const handler = stub['on' + name];
      if (typeof handler === 'function') handler.call(stub, e);
    }
    function finish() {
      updating = true;
      fire('updatestart');
      setTimeout(() => { updating = false; fire('update'); fire('updateend'); }, 0);
    }
    return stub;
  };

  // Titelbild statt des leeren Videos
  setInterval(() => {
    const player = document.querySelector('ytmusic-player[video-mode]');
    const img = player && player.querySelector('#song-image img');
    const m = navigator.mediaSession && navigator.mediaSession.metadata;
    if (!img || !m) return;
    const art = (m.artwork || []).slice().sort((a, b) => (parseInt(b.sizes) || 0) - (parseInt(a.sizes) || 0))[0];
    if (art && art.src && img.src !== art.src) img.src = art.src;
  }, 1500);
}

let mode = { light: false, audioOnly: false };
try { mode = ipcRenderer.sendSync('perf:mode') || mode; } catch { /* Standard */ }

function runInPage(func) {
  if (contextBridge && typeof contextBridge.executeInMainWorld === 'function') {
    contextBridge.executeInMainWorld({ func });
  } else if (webFrame) {
    webFrame.executeJavaScript(`(${func.toString()})()`);
  }
}

runInPage(captureMediaActions);
if (mode.audioOnly === true) runInPage(audioOnlyMode);
else if (mode.light === true) runInPage(preferLightVideo);
