'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lastfm', {
  get: () => ipcRenderer.invoke('lastfm:get'),
  start: (apiKey, apiSecret) => ipcRenderer.invoke('lastfm:start', String(apiKey), String(apiSecret)),
  finish: () => ipcRenderer.invoke('lastfm:finish'),
  disconnect: () => ipcRenderer.invoke('lastfm:disconnect'),
  setEnabled: (on) => ipcRenderer.invoke('lastfm:enabled', !!on),
  openApiPage: () => ipcRenderer.send('lastfm:open-api-page')
});
