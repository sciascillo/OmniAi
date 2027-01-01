const { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, session, shell, webContents } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('fs');
const path = require('path');

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};


// --- Downloads go straight to the Windows Downloads folder ---
const downloadSessions = new Set();
function uniqueDownloadPath(filename) {
  const dir = app.getPath('downloads');
  const ext = path.extname(filename);
  const base = path.basename(filename, ext) || 'download';
  let candidate = path.join(dir, filename);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(dir, `${base} (${counter})${ext}`);
    counter += 1;
  }
  return candidate;
}

function sendDownloadStatus(payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('download:status', payload);
  }
}

function setupDownloads(ses) {
  if (!ses || downloadSessions.has(ses)) return;
  downloadSessions.add(ses);
  ses.on('will-download', (_event, item) => {
    const savePath = uniqueDownloadPath(item.getFilename());
    item.setSavePath(savePath);
    sendDownloadStatus({ state: 'started', filename: path.basename(savePath) });
    item.once('done', (_e, state) => {
      sendDownloadStatus({
        state,
        filename: path.basename(savePath),
        path: state === 'completed' ? savePath : null
      });
    });
  });
}

ipcMain.handle('downloads:open-folder', async () => {
  await shell.openPath(app.getPath('downloads'));
  return true;
});
ipcMain.handle('downloads:show-item', (_event, filePath) => {
  if (typeof filePath !== 'string') return false;
  const dir = app.getPath('downloads');
  if (!path.resolve(filePath).startsWith(path.resolve(dir) + path.sep)) return false;
  shell.showItemInFolder(filePath);
  return true;
});

function prepareSession(partition) {
  if (typeof partition !== 'string' || !partition.startsWith('persist:omniai-')) return;
  const ses = session.fromPartition(partition);
  setupDownloads(ses);
  // Voice/chat features of the AI services may need microphone/camera/notifications.
  ses.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(permission));
  });
  ses.setPermissionCheckHandler((_contents, permission) =>
    ['media', 'notifications', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen'].includes(permission)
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


// --- Right-click menu: copy/paste across panels ---
// The renderer registers which account sits in each visible panel so the
// menu can offer "send selection to another panel" by name.
const panelRegistry = new Map(); // webContentsId -> { label, slot }
ipcMain.on('panels:register', (_event, panels) => {
  panelRegistry.clear();
  for (const panel of panels || []) {
    if (panel && Number.isInteger(panel.webContentsId)) {
      panelRegistry.set(panel.webContentsId, { label: String(panel.label || 'Pannello'), slot: panel.slot });
    }
  }
});

function showContextMenu(contents, params) {
  const selection = (params.selectionText || '').trim();
  const flags = params.editFlags || {};
  const template = [];
  if (params.isEditable) {
    template.push(
      { label: 'Taglia', role: 'cut', enabled: flags.canCut },
      { label: 'Copia', role: 'copy', enabled: flags.canCopy },
      { label: 'Incolla', role: 'paste', enabled: flags.canPaste },
      { label: 'Incolla come testo semplice', role: 'pasteAndMatchStyle', enabled: flags.canPaste },
      { type: 'separator' },
      { label: 'Seleziona tutto', role: 'selectAll' }
    );
  } else if (selection) {
    template.push({ label: 'Copia', role: 'copy' });
    const targets = [...panelRegistry.entries()].filter(([id]) => id !== contents.id);
    if (targets.length) {
      template.push({
        label: 'Invia selezione a pannello',
        submenu: targets.map(([id, panel]) => ({
          label: panel.label,
          click: () => {
            const target = webContents.fromId(id);
            if (!target || target.isDestroyed()) return;
            target.focus();
            target.insertText(selection);
          }
        }))
      });
    }
    template.push({ label: 'Seleziona tutto', role: 'selectAll' });
  }
  if (params.linkURL) {
    if (template.length) template.push({ type: 'separator' });
    template.push(
      { label: 'Apri link in questo pannello', click: () => contents.loadURL(params.linkURL) },
      { label: 'Apri link nel browser', click: () => shell.openExternal(params.linkURL) },
      { label: 'Copia indirizzo link', click: () => clipboard.writeText(params.linkURL) }
    );
  }
  if (params.mediaType === 'image' && params.srcURL) {
    if (template.length) template.push({ type: 'separator' });
    template.push(
      { label: 'Copia immagine', click: () => contents.copyImageAt(params.x, params.y) },
      { label: 'Copia indirizzo immagine', click: () => clipboard.writeText(params.srcURL) },
      { label: 'Salva immagine…', click: () => contents.downloadURL(params.srcURL) }
    );
  }
  if (contents.getType() === 'webview') {
    if (template.length) template.push({ type: 'separator' });
    template.push(
      { label: 'Indietro', enabled: contents.navigationHistory.canGoBack(), click: () => contents.navigationHistory.goBack() },
      { label: 'Avanti', enabled: contents.navigationHistory.canGoForward(), click: () => contents.navigationHistory.goForward() },
      { label: 'Ricarica pannello', click: () => contents.reload() }
    );
  }
  if (!template.length) return;
  Menu.buildFromTemplate(template).popup({ window: BrowserWindow.fromWebContents(contents) || undefined });
}

app.on('web-contents-created', (_event, contents) => {
  contents.on('context-menu', (_e, params) => showContextMenu(contents, params));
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

// --- Auto-update from GitHub Releases (sciascillo/OmniAi) ---
function sendUpdateStatus(message) {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('update:status', message);
  }
}

function setupAutoUpdate() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdateStatus('Controllo aggiornamenti…'));
  autoUpdater.on('update-available', (info) =>
    sendUpdateStatus(`Aggiornamento ${info.version} disponibile, download in corso…`)
  );
  autoUpdater.on('update-not-available', () =>
    sendUpdateStatus(`OmniAi ${app.getVersion()} è aggiornata.`)
  );
  autoUpdater.on('download-progress', (progress) =>
    sendUpdateStatus(`Download aggiornamento: ${Math.round(progress.percent)}%`)
  );
  autoUpdater.on('error', (error) => {
    console.error('Auto-update error:', error);
    sendUpdateStatus('Controllo aggiornamenti non riuscito.');
  });
  autoUpdater.on('update-downloaded', async (info) => {
    sendUpdateStatus(`Aggiornamento ${info.version} pronto.`);
    const win = BrowserWindow.getAllWindows()[0];
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Aggiornamento OmniAi',
      message: `OmniAi ${info.version} è stata scaricata.`,
      detail: 'Vuoi riavviare ora per installarla? Altrimenti verrà installata alla prossima chiusura.',
      buttons: ['Riavvia e aggiorna', 'Più tardi'],
      defaultId: 0,
      cancelId: 1
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    sendUpdateStatus('Aggiornamenti attivi solo nella versione installata.');
    return false;
  }
  try {
    await autoUpdater.checkForUpdates();
    return true;
  } catch (error) {
    console.error('Auto-update check failed:', error);
    sendUpdateStatus('Controllo aggiornamenti non riuscito.');
    return false;
  }
}

ipcMain.handle('update:check', () => checkForUpdates());
ipcMain.handle('app:version', () => app.getVersion());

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
    setupDownloads(session.defaultSession);
    setupAutoUpdate();
    createWindow();
    // Check GitHub Releases shortly after startup, without blocking the UI.
    setTimeout(checkForUpdates, 4000);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
