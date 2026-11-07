'use strict';

// Läuft nur im Anmeldefenster. Passt die JavaScript-Sicht des Browsers an die
// Firefox-Kennung an, damit Google keinen Widerspruch zwischen gesendetem
// User-Agent und den Chromium-Eigenschaften der Seite findet.
const { contextBridge, webFrame } = require('electron');

function looksLikeFirefox() {
  const define = (obj, prop, value) => {
    try {
      Object.defineProperty(obj, prop, { get: () => value, configurable: true });
    } catch (e) { /* ignorieren */ }
  };
  define(Navigator.prototype, 'userAgentData', undefined);
  define(Navigator.prototype, 'vendor', '');
  define(Navigator.prototype, 'productSub', '20100101');
}

if (contextBridge && typeof contextBridge.executeInMainWorld === 'function') {
  contextBridge.executeInMainWorld({ func: looksLikeFirefox });
} else if (webFrame) {
  webFrame.executeJavaScript(`(${looksLikeFirefox.toString()})()`);
}
