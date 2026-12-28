const { contextBridge, ipcRenderer } = require('electron');

function on(channel, callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('pet', {
  setIgnoreMouse: ignore => ipcRenderer.send('ignore', !!ignore),
  showMenu: () => ipcRenderer.send('menu'),
  onCursor: callback => on('cursor', callback),
  onMode: callback => on('mode', callback),
  onShellError: callback => on('shell-error', callback)
});
