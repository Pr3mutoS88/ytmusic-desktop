'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Texte in der eingestellten Sprache (Deutsch/Englisch)
let i18n = { lang: 'de', strings: {} };
try { i18n = ipcRenderer.sendSync('i18n:strings', 'mini') || i18n; } catch { /* Standardtexte */ }
contextBridge.exposeInMainWorld('i18n', { lang: String(i18n.lang), strings: { ...i18n.strings } });

contextBridge.exposeInMainWorld('mini', {
  onState: (cb) => ipcRenderer.on('mini:state', (_e, state) => cb(state)),
  action: (name) => ipcRenderer.send('mini:action', String(name)),
  seek: (fraction) => ipcRenderer.send('mini:seek', Number(fraction))
});
