'use strict';

const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const FILMX_ORIGIN = 'https://filmx.is-best.net';
const SITE_ENTRY = path.join(__dirname, 'site', 'index.html');
let updateDialogOpen = false;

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

function compareVersions(a, b) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

function getUpdateMetadataName(platform) {
  if (platform === 'win32') return 'latest.yml';
  if (platform === 'darwin') return 'latest-mac.yml';
  if (platform === 'linux') return 'latest-linux.yml';
  return null;
}

async function getLatestDesktopUpdateUrl() {
  const metadataName = getUpdateMetadataName(process.platform);
  if (!metadataName) return null;

  const response = await fetch(
    'https://api.github.com/repos/FinalXGamers/FilmX-Releases/releases?per_page=100',
    { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'FilmX-Desktop-Updater' } }
  );
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);

  const releases = await response.json();
  const platformAssetPattern = process.platform === 'win32' ? /-Windows-Setup\.exe$/ :
    process.platform === 'darwin' ? /-macOS\.zip$/ : /-Linux\.AppImage$/;
  const latest = releases.filter((release) => {
    const assets = release && Array.isArray(release.assets) ? release.assets : [];
    return release && !release.draft && !release.prerelease &&
      /^desktop-v\d+\.\d+\.\d+$/.test(release.tag_name || '') &&
      assets.some((asset) => asset.name === metadataName) &&
      assets.some((asset) => platformAssetPattern.test(asset.name || ''));
  }).sort((a, b) =>
    compareVersions(b.tag_name.slice('desktop-v'.length), a.tag_name.slice('desktop-v'.length))
  )[0];

  if (!latest) return null;
  return `https://github.com/FinalXGamers/FilmX-Releases/releases/download/${latest.tag_name}/`;
}

function showUpdaterDialog(options) {
  const parent = BrowserWindow.getAllWindows().find((window) => !window.isDestroyed());
  return parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options);
}

function startDesktopUpdateCheck() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.on('error', (error) => {
    console.error('FilmX desktop update failed:', error);
    const window = BrowserWindow.getAllWindows().find((item) => !item.isDestroyed());
    if (window) window.setProgressBar(-1);
  });
  autoUpdater.on('download-progress', (progress) => {
    const window = BrowserWindow.getAllWindows().find((item) => !item.isDestroyed());
    if (window) window.setProgressBar(progress.percent / 100);
  });
  autoUpdater.on('update-available', async (info) => {
    if (updateDialogOpen) return;
    updateDialogOpen = true;
    try {
      const { response } = await showUpdaterDialog({
        type: 'info',
        title: `FilmX ${info.version} is available`,
        message: 'A new version of FilmX is ready.',
        detail: 'The update downloads to FilmX’s private updater cache, not your Downloads folder.',
        buttons: ['Download update', 'Later'],
        defaultId: 0,
        cancelId: 1
      });
      if (response === 0) await autoUpdater.downloadUpdate();
    } catch (error) {
      console.error('Could not start the FilmX desktop update:', error);
    } finally {
      updateDialogOpen = false;
    }
  });
  autoUpdater.on('update-downloaded', async (info) => {
    const window = BrowserWindow.getAllWindows().find((item) => !item.isDestroyed());
    if (window) window.setProgressBar(-1);
    if (updateDialogOpen) return;
    updateDialogOpen = true;
    try {
      const { response } = await showUpdaterDialog({
        type: 'info',
        title: `FilmX ${info.version} is downloaded`,
        message: 'Install the update and restart FilmX now?',
        buttons: ['Restart and install', 'Later'],
        defaultId: 0,
        cancelId: 1
      });
      if (response === 0) autoUpdater.quitAndInstall(false, true);
    } catch (error) {
      console.error('Could not install the FilmX desktop update:', error);
    } finally {
      updateDialogOpen = false;
    }
  });

  getLatestDesktopUpdateUrl().then((url) => {
    if (!url) {
      console.warn(`No FilmX desktop update feed is available for ${process.platform}.`);
      return;
    }
    autoUpdater.setFeedURL({ provider: 'generic', url });
    return autoUpdater.checkForUpdates();
  }).catch((error) => {
    console.error('Could not check for FilmX desktop updates:', error);
  });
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
  startDesktopUpdateCheck();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
