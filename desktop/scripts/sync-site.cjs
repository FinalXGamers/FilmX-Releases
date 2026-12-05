'use strict';

const fs = require('node:fs');
const path = require('node:path');

const projectDir = path.resolve(__dirname, '..');
const releaseSiteDir = path.resolve(projectDir, '..', 'website-update');
const sourceDir = path.resolve(
  process.env.FILMX_WEB_SOURCE || releaseSiteDir
);
const siteDir = path.join(projectDir, 'site');

if (!fs.existsSync(path.join(sourceDir, 'index.html'))) {
  throw new Error(`FilmX website source was not found at ${sourceDir}`);
}

for (const name of ['css', 'js']) {
  fs.cpSync(path.join(sourceDir, name), path.join(siteDir, name), {
    recursive: true,
    force: true
  });
}

for (const name of ['index.html', 'manifest.json']) {
  fs.copyFileSync(path.join(sourceDir, name), path.join(siteDir, name));
}

for (const name of ['assets/logo-mark.svg', 'index.html', 'js/app.js', 'js/suggest.js']) {
  fs.copyFileSync(path.join(releaseSiteDir, name), path.join(siteDir, name));
}

const dataPath = path.join(siteDir, 'js', 'data.js');
const data = fs.readFileSync(dataPath, 'utf8');
if (!data.includes("'use strict';")) {
  throw new Error(`Could not add the desktop marker to ${dataPath}`);
}
fs.writeFileSync(dataPath, data.replace("'use strict';", "'use strict';\n\nFMX.isDesktopApp = true;"));

console.log(`Copied the FilmX website into ${siteDir}`);
