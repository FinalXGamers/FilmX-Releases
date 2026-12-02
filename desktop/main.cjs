'use strict';

const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const FILMX_ORIGIN = 'https://filmx.is-best.net';
const SITE_ENTRY = path.join(__dirname, 'site', 'index.html');

function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') shell.openExternal(parsed.href);
  } catch (error) {
    console.error('Blocked invalid external URL:', error);
  }
}

function isDesktopUpdateUrl(url) {
  const assetByPlatform = {
    win32: 'Windows-Setup\\.exe',
    darwin: 'macOS\\.dmg',
    linux: 'Linux\\.AppImage'
  };
  const asset = assetByPlatform[process.platform];
  if (!asset) return false;

  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(
      new RegExp('^/FinalXGamers/FilmX-Releases/releases/download/desktop-v(\\d+\\.\\d+\\.\\d+)/FilmX-(\\d+\\.\\d+\\.\\d+)-' + asset + '$')
    );
    return parsed.origin === 'https://github.com' && !!match && match[1] === match[2];
  } catch {
    return false;
  }
}

function isFeedbackFallbackUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.origin === FILMX_ORIGIN &&
      parsed.pathname === '/' &&
      parsed.hash.indexOf('#/suggest?draft=') === 0;
  } catch {
    return false;
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 640,
    show: false,
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon-512.png'),
    autoHideMenuBar: process.platform !== 'darwin',
    backgroundColor: '#080a0f',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  window.webContents.on('page-title-updated', (event) => {
    event.preventDefault();
    window.setTitle('FilmX · Made By FinalXGamers');
  });
  window.webContents.on('context-menu', (event) => {
    event.preventDefault();
  });
  window.once('ready-to-show', () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isDesktopUpdateUrl(url) || isFeedbackFallbackUrl(url)) openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.setUserAgent(
    window.webContents.getUserAgent() + ' FilmXDesktop/' + app.getVersion() + ' FilmXPlatform/' + process.platform
  );
  window.webContents.on('will-navigate', (event, url) => {
    try {
      const target = new URL(url);
      if (target.protocol === 'file:' &&
          path.resolve(fileURLToPath(target)) === path.resolve(SITE_ENTRY)) {
        return;
      }
      if (isDesktopUpdateUrl(url)) {
        event.preventDefault();
        openExternal(target.href);
        return;
      }
      if (isFeedbackFallbackUrl(url)) {
        event.preventDefault();
        openExternal(target.href);
        return;
      }
    } catch (error) {
      console.error('Blocked invalid navigation:', error);
    }
    event.preventDefault();
  });
  window.loadFile(SITE_ENTRY).catch((error) => {
    console.error('Could not load the bundled FilmX interface:', error);
    window.close();
  });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
