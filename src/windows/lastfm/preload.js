'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Texte in der eingestellten Sprache (Deutsch/Englisch)
let i18n = { lang: 'de', strings: {} };
try { i18n = ipcRenderer.sendSync('i18n:strings', 'lastfm') || i18n; } catch { /* Standardtexte */ }
contextBridge.exposeInMainWorld('i18n', { lang: String(i18n.lang), strings: { ...i18n.strings } });

contextBridge.exposeInMainWorld('lastfm', {
  get: () => ipcRenderer.invoke('lastfm:get'),
  start: (apiKey, apiSecret) => ipcRenderer.invoke('lastfm:start', String(apiKey), String(apiSecret)),
  finish: () => ipcRenderer.invoke('lastfm:finish'),
  disconnect: () => ipcRenderer.invoke('lastfm:disconnect'),
  setEnabled: (on) => ipcRenderer.invoke('lastfm:enabled', !!on),
  openApiPage: () => ipcRenderer.send('lastfm:open-api-page')
});
