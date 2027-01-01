const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('omniai', {
  prepareSession: (partition) => ipcRenderer.invoke('session:prepare', partition),
  clearSession: (partition) => ipcRenderer.invoke('session:clear', partition),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url)
});
