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

let light = false;
try { light = ipcRenderer.sendSync('perf:light') === true; } catch { /* Standard */ }

function runInPage(func) {
  if (contextBridge && typeof contextBridge.executeInMainWorld === 'function') {
    contextBridge.executeInMainWorld({ func });
  } else if (webFrame) {
    webFrame.executeJavaScript(`(${func.toString()})()`);
  }
}

runInPage(captureMediaActions);
if (light) runInPage(preferLightVideo);
