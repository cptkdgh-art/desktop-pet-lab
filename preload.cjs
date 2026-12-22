const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pet', {
  setIgnoreMouse: ignore => ipcRenderer.send('ignore', !!ignore),
  showMenu: () => ipcRenderer.send('menu'),
  onCursor: cb => {ipcRenderer.on('cursor', (_event,x,y) => cb(x,y));},
  onMode: cb => {ipcRenderer.on('mode', (_event,mode) => cb(mode));}
});
