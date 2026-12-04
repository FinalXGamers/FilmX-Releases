'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('filmxUpdate', {
  onState(callback) {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('filmx-update:state', listener);
    return () => ipcRenderer.removeListener('filmx-update:state', listener);
  },
  download() {
    ipcRenderer.send('filmx-update:download');
  },
  later() {
    ipcRenderer.send('filmx-update:later');
  },
  install() {
    ipcRenderer.send('filmx-update:install');
  }
});
