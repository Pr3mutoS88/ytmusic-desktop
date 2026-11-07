'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mini', {
  onState: (cb) => ipcRenderer.on('mini:state', (_e, state) => cb(state)),
  action: (name) => ipcRenderer.send('mini:action', String(name)),
  seek: (fraction) => ipcRenderer.send('mini:seek', Number(fraction))
});
