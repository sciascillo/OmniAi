const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('omniai', {
  prepareSession: (partition) => ipcRenderer.invoke('session:prepare', partition),
  clearSession: (partition) => ipcRenderer.invoke('session:clear', partition),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  registerPanels: (panels) => ipcRenderer.send('panels:register', panels),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  onDownloadStatus: (callback) => ipcRenderer.on('download:status', (_event, payload) => callback(payload)),
  openDownloads: () => ipcRenderer.invoke('downloads:open-folder'),
  showDownload: (filePath) => ipcRenderer.invoke('downloads:show-item', filePath),
  onUpdateStatus: (callback) => ipcRenderer.on('update:status', (_event, message) => callback(message))
});
