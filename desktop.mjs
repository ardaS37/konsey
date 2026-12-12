import path from 'node:path';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { app, BrowserWindow, dialog, Menu, safeStorage, shell } from 'electron';
import { startServer } from './server.mjs';
import { createDesktopTools } from './lib/electron-tools.mjs';
import { createPreview } from './lib/preview.mjs';
import { createTerminals } from './lib/terminals.mjs';
import { translate } from './ui/i18n.js';

app.setName('Konsey');
app.setAppUserModelId('io.github.ardas37.tezgah');

let mainWindow;
let local;
let pickerOpen = false;
const desktopTools = createDesktopTools(() => mainWindow);
const preview = createPreview(() => mainWindow);

function openVSCode(file) {
  let executable = 'code';
  if (process.platform === 'win32') {
    const installations = [
      process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs', 'Microsoft VS Code'),
      ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map((root) => path.join(root, 'Microsoft VS Code')),
      ...(process.env.PATH ?? '').split(path.delimiter).map((entry) => entry.replace(/^"|"$/g, '')).filter(path.isAbsolute)
        .flatMap((entry) => [entry, path.resolve(entry, '..')]),
    ].filter(Boolean);
    executable = installations.map((directory) => path.join(directory, 'Code.exe')).find(existsSync) ?? 'Code.exe';
  }
  return new Promise((resolve) => {
    const child = spawn(executable, [file], { detached: true, stdio: 'ignore', windowsHide: true });
    child.once('spawn', () => { child.unref(); resolve(''); });
    child.once('error', () => resolve('VS Code bulunamadı. Kurulumunu veya PATH ayarını kontrol et.'));
  });
}

function focusWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

async function pickFolder(locale) {
  if (!mainWindow || mainWindow.isDestroyed() || pickerOpen) return '';
  pickerOpen = true;
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: translate(locale, 'Konsey · Proje klasörü aç'),
      buttonLabel: translate(locale, 'Klasörü seç'),
      properties: ['openDirectory'],
    });
    return result.canceled ? '' : result.filePaths[0];
  } finally { pickerOpen = false; }
}

function configureWindow(window, url) {
  const entry = new URL(url);
  const isWorkbench = (candidate) => {
    try {
      const target = new URL(candidate);
      return target.origin === entry.origin && target.pathname === '/';
    } catch { return false; }
  };
  const contents = window.webContents;
  contents.setWindowOpenHandler(({ url }) => {
    const target = URL.parse(url);
    if (target && ['https:', 'http:'].includes(target.protocol) && !target.username && !target.password) {
      void shell.openExternal(target.href).catch(() => {});
    }
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event) => { if (!isWorkbench(event.url)) event.preventDefault(); });
  contents.on('will-redirect', (event) => { if (!isWorkbench(event.url)) event.preventDefault(); });
  contents.session.setPermissionCheckHandler((sender, permission, origin) =>
    sender === contents && origin === entry.origin && permission === 'clipboard-sanitized-write');
  contents.session.setPermissionRequestHandler((sender, permission, callback, details) =>
    callback(sender === contents && details.isMainFrame && isWorkbench(details.requestingUrl) && permission === 'clipboard-sanitized-write'));
  contents.on('will-prevent-unload', (event) => {
    const locale = local?.getLocale();
    const response = dialog.showMessageBoxSync(window, {
      type: 'warning',
      title: 'Konsey',
      message: translate(locale, 'Konsey kapatılsın mı?'),
      detail: translate(locale, 'Kaydedilmemiş düzenlemeler, çalışan ajanlar veya sıradaki aktarımlar var.'),
      buttons: ['Açık tut', 'Kapat'].map((label) => translate(locale, label)),
      defaultId: 0,
      cancelId: 0,
    });
    if (response === 1) event.preventDefault();
  });
}

async function open() {
  Menu.setApplicationMenu(null);
  local = await startServer({
    folderPicker: pickFolder,
    openObsidian: (url) => shell.openExternal(url),
    secretStorage: process.platform !== 'linux' || ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(safeStorage.getSelectedStorageBackend()) ? safeStorage : undefined,
    temporarySecrets: process.platform === 'linux',
    async openProjectItem(file, action) {
      if (action === 'reveal') shell.showItemInFolder(file);
      else if (action === 'vscode') return openVSCode(file);
      else return shell.openPath(file);
    },
    desktopTools: desktopTools.handlers,
    preview,
    terminals: createTerminals(),
    exampleDir: app.isPackaged ? path.join(process.resourcesPath, 'example') : undefined,
  });

  const window = new BrowserWindow({
    title: 'Konsey',
    icon: path.join(app.getAppPath(), process.platform === 'win32' ? 'assets/konsey.ico' : 'ui/logo.png'),
    width: 1500,
    height: 940,
    minWidth: 740,
    minHeight: 520,
    backgroundColor: '#14161b',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: 'tezgah-workbench',
    },
  });
  mainWindow = window;
  window.once('ready-to-show', focusWindow);
  window.on('closed', () => { mainWindow = undefined; preview.close(); desktopTools.close(); });
  configureWindow(window, local.url);
  await window.loadURL(local.url);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focusWindow);
  app.on('window-all-closed', async () => {
    try { await local?.close(); }
    finally { app.quit(); }
  });
  app.whenReady().then(open).catch((error) => {
    const locale = local?.getLocale();
    dialog.showErrorBox(translate(locale, 'Konsey açılamadı'), translate(locale, error.message));
    app.exit(1);
  });
}
