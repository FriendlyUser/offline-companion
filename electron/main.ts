import { app, BrowserWindow, globalShortcut, ipcMain, Menu, session, Tray, nativeImage } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';

const DEV_URL = process.env.VITE_DEV_SERVER_URL || '';
const isDev = DEV_URL.length > 0;
const isSmoke = process.argv.includes('--smoke-test');
const isMac = process.platform === 'darwin';

let win: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;
let transparentMode = false;

interface Bounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

function storeFile(): string {
  return path.join(app.getPath('userData'), 'companion-store.json');
}
function boundsFile(): string {
  return path.join(app.getPath('userData'), 'window-bounds.json');
}
function iconPath(): string {
  return path.join(__dirname, '..', '..', 'build', 'icon.png');
}

function loadBounds(): Bounds {
  try {
    const raw = fs.readFileSync(boundsFile(), 'utf-8');
    const b = JSON.parse(raw) as Bounds;
    if (typeof b.width === 'number' && typeof b.height === 'number') return b;
  } catch {
    /* first run */
  }
  return { width: 420, height: 760 };
}

function saveBounds(): void {
  if (!win || win.isDestroyed()) return;
  try {
    fs.writeFileSync(boundsFile(), JSON.stringify(win.getBounds()), 'utf-8');
  } catch {
    /* non-fatal */
  }
}

function sendAction(action: string): void {
  win?.webContents.send('companion:action', action);
}

function toggleWindow(): void {
  if (!win || win.isDestroyed()) return;
  if (win.isVisible()) {
    saveBounds();
    win.hide();
  } else {
    win.show();
    win.focus();
  }
}

function createWindow(): void {
  const b = loadBounds();
  win = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: Math.max(340, b.width),
    height: Math.max(520, b.height),
    minWidth: 340,
    minHeight: 520,
    transparent: transparentMode,
    frame: !transparentMode,
    hasShadow: !transparentMode,
    backgroundColor: transparentMode ? '#00000000' : '#12101d',
    title: 'Companion',
    show: !isSmoke,
    icon: fs.existsSync(iconPath()) ? iconPath() : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => {
    let devOrigin = '';
    try {
      devOrigin = isDev ? new URL(DEV_URL).origin : '';
    } catch {
      devOrigin = '';
    }
    if (url.startsWith('file://') || (devOrigin && url.startsWith(devOrigin))) return;
    e.preventDefault();
  });

  win.on('close', (e) => {
    saveBounds();
    if (isMac && !quitting) {
      e.preventDefault();
      win?.hide();
    }
  });
  win.on('closed', () => {
    win = null;
  });
  win.once('ready-to-show', () => {
    if (!isSmoke) win?.show();
  });

  if (isDev) {
    void win.loadURL(DEV_URL);
  } else {
    void win.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  if (isSmoke) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(() => app.quit(), 400);
    });
    setTimeout(() => app.quit(), 20000);
  }
}

function createTray(): void {
  try {
    const icon = iconPath();
    if (!fs.existsSync(icon)) return;
    const img = nativeImage.createFromPath(icon);
    if (img.isEmpty()) return;
    tray = new Tray(img.resize({ width: 20, height: 20 }));
    tray.setToolTip('Companion — offline desktop friend');
    const menu = Menu.buildFromTemplate([
      { label: 'Show / hide Companion', click: () => toggleWindow() },
      { type: 'separator' },
      { label: 'Start / pause focus timer', click: () => sendAction('toggle-pomodoro') },
      { label: 'Pet Companion', click: () => sendAction('pet') },
      { type: 'separator' },
      { label: 'Go to Tasks', click: () => sendAction('tab:tasks') },
      { label: 'Go to Notes', click: () => sendAction('tab:notes') },
      { label: 'Lock vault', click: () => sendAction('lock') },
      { type: 'separator' },
      {
        label: 'Quit Companion',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
    tray.on('click', () => toggleWindow());
  } catch {
    tray = null; // tray is optional; the window works without it
  }
}

function setupSecurity(): void {
  const ses = session.defaultSession;

  // Hard network block: the only allowed request is the local Vite dev
  // server while developing. In production builds everything is denied.
  let devOrigin = '';
  try {
    devOrigin = isDev ? new URL(DEV_URL).origin : '';
  } catch {
    devOrigin = '';
  }
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, cb) => {
    if (devOrigin && details.url.startsWith(devOrigin)) cb({ cancel: false });
    else cb({ cancel: true });
  });

  // Permissions: notifications only (the user still has to grant them
  // in the renderer via the Privacy centre button). Everything else denied.
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'notifications');
  });
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'notifications');

  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (e) => e.preventDefault());
  });
}

function setupIpc(): void {
  ipcMain.handle('store:read', () => {
    try {
      const f = storeFile();
      return fs.existsSync(f) ? fs.readFileSync(f, 'utf-8') : null;
    } catch {
      return null;
    }
  });

  ipcMain.handle('store:write', (_e, data: unknown) => {
    if (typeof data !== 'string' || data.length > 8 * 1024 * 1024) return false;
    try {
      const f = storeFile();
      const tmp = f + '.tmp';
      fs.writeFileSync(tmp, data, 'utf-8');
      fs.renameSync(tmp, f);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('window:set-always-on-top', (_e, v: unknown) => {
    win?.setAlwaysOnTop(v === true);
    return true;
  });

  ipcMain.handle('window:set-transparent', (_e, v: unknown) => {
    const target = v === true;
    if (target === transparentMode) return true;
    transparentMode = target;
    saveBounds();
    const old = win;
    createWindow();
    if (old && !old.isDestroyed()) old.close();
    return true;
  });

  ipcMain.handle('window:minimize', () => {
    win?.minimize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    win?.close();
    return true;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (!win.isVisible()) win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    setupSecurity();
    setupIpc();
    createWindow();
    createTray();

    try {
      globalShortcut.register('CommandOrControl+Shift+Space', () => toggleWindow());
    } catch {
      /* shortcut unavailable — tray still works */
    }

    app.on('activate', () => {
      if (!win || win.isDestroyed()) createWindow();
      else if (!win.isVisible()) win.show();
    });

  });

  app.on('before-quit', () => {
    quitting = true;
    saveBounds();
    try {
      globalShortcut.unregisterAll();
    } catch {
      /* ignore */
    }
  });

  app.on('window-all-closed', () => {
    if (!isMac) app.quit();
  });
}