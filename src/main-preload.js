'use strict';

// Läuft im Hauptfenster, bevor YouTube Music seine eigenen Skripte startet.
//
// YouTube Music meldet für "Nächster/Vorheriger Titel" Funktionen bei der
// Media-Session-Schnittstelle an – dieselben, die Medientasten und das
// Sound-Applet des Desktops (MPRIS) aufrufen. Hier werden sie mitgeschrieben,
// damit Mini-Player, Tray und Tastenkürzel genau diese Funktionen nutzen können,
// statt Knöpfe in der Oberfläche zu suchen.

const { contextBridge, webFrame } = require('electron');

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

if (contextBridge && typeof contextBridge.executeInMainWorld === 'function') {
  contextBridge.executeInMainWorld({ func: captureMediaActions });
} else if (webFrame) {
  webFrame.executeJavaScript(`(${captureMediaActions.toString()})()`);
}
