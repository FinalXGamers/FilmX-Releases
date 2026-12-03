'use strict';

const fs = require('node:fs');
const path = require('node:path');

const projectDir = path.resolve(__dirname, '..');
const tvEdition = process.argv.includes('--tv');
const flavor = tvEdition ? 'tv' : 'phone';
const buildType = process.argv.includes('--release') ? 'release' : 'debug';
const apkPath = path.join(projectDir, 'android', 'app', 'build', 'outputs', 'apk',
  flavor, buildType, 'app-' + flavor + '-' + buildType + '.apk');
const downloadDir = path.resolve(
  process.env.FILMX_APK_OUTPUT_DIR || path.join(projectDir, '..', 'FilmX', 'downloads')
);
const downloadPath = path.join(downloadDir, tvEdition ? 'FilmX-TV.apk' : 'FilmX.apk');

if (!fs.existsSync(apkPath)) {
  throw new Error(`Debug APK was not found at ${apkPath}. Build it first with npm run apk:debug.`);
}

fs.mkdirSync(downloadDir, { recursive: true });
fs.copyFileSync(apkPath, downloadPath);
console.log(`Copied APK to ${downloadPath}`);
