'use strict';

const fs = require('node:fs');
const path = require('node:path');

const projectDir = path.resolve(__dirname, '..');
const sourceDir = path.resolve(
  process.env.FILMX_WEB_SOURCE || path.join(projectDir, '..', 'FilmX')
);
const webDir = path.join(projectDir, 'www');

if (!fs.existsSync(path.join(sourceDir, 'index.html'))) {
  throw new Error(`FilmX source was not found at ${sourceDir}`);
}

for (const name of ['assets', 'css', 'js']) {
  fs.cpSync(path.join(sourceDir, name), path.join(webDir, name), {
    recursive: true,
    force: true
  });
}

for (const name of ['index.html', 'manifest.json', 'sw.js']) {
  fs.copyFileSync(path.join(sourceDir, name), path.join(webDir, name));
}

for (const staleManifest of [
  path.join(webDir, 'manifest.webmanifest'),
  path.join(projectDir, 'android', 'app', 'src', 'main', 'assets', 'public', 'manifest.webmanifest')
]) {
  if (fs.existsSync(staleManifest)) fs.rmSync(staleManifest);
}

const appPath = path.join(webDir, 'js', 'app.js');
const appSource = fs.readFileSync(appPath, 'utf8');
const serviceWorkerCheck = "if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {";
const nativeAwareCheck = "if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0 &&\n" +
  '      !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {';

if (!appSource.includes(serviceWorkerCheck)) {
  throw new Error(`Could not find the expected service-worker check in ${appPath}`);
}

fs.writeFileSync(appPath, appSource.replace(serviceWorkerCheck, nativeAwareCheck));
console.log(`Copied FilmX web files from ${sourceDir} to ${webDir}`);
