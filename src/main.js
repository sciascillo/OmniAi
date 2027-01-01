const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const path = require('path');

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

function prepareSession(partition) {
  if (typeof partition !== 'string' || !partition.startsWith('persist:omniai-')) return;
  const ses = session.fromPartition(partition);
  // Voice/chat features of the AI services may need microphone/camera/notifications.
  ses.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(['media', 'notifications', 'clipboard-read', 'fullscreen'].includes(permission));
  });
  ses.setPermissionCheckHandler((_contents, permission) =>
    ['media', 'notifications', 'clipboard-read', 'fullscreen'].includes(permission)
  );
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 950,
    minWidth: 1000,
    minHeight: 640,
    backgroundColor: '#0a1122',
    title: 'OmniAi',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.on('web-contents-created', (_event, contents) => {
  if (contents.getType() !== 'webview') return;
  // OAuth/login popups open in a real window sharing the account's session,
  // so the login lands in the right isolated profile.
  contents.setWindowOpenHandler(({ url }) => {
    if (isHttpUrl(url)) {
      const popup = new BrowserWindow({
        width: 560,
        height: 720,
        autoHideMenuBar: true,
        backgroundColor: '#0a1122',
        webPreferences: {
          session: contents.session,
          contextIsolation: true,
          nodeIntegration: false
        }
      });
      popup.removeMenu();
      popup.loadURL(url);
    }
    return { action: 'deny' };
  });
});

ipcMain.handle('session:prepare', (_event, partition) => prepareSession(partition));

ipcMain.handle('session:clear', async (_event, partition) => {
  if (typeof partition !== 'string' || !partition.startsWith('persist:omniai-')) return false;
  const ses = session.fromPartition(partition);
  await ses.clearStorageData();
  await ses.clearCache();
  return true;
});

ipcMain.handle('shell:open-external', async (_event, url) => {
  if (!isHttpUrl(url)) return false;
  await shell.openExternal(url);
  return true;
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
