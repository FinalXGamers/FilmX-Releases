'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectDir = path.resolve(__dirname, '..');
const toolsDir = path.join(projectDir, '.tools');
const flavor = process.argv.includes('--tv') ? 'Tv' : 'Phone';
const releaseBuild = process.argv.includes('--release');
const studioJbr = path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Android', 'Android Studio', 'jbr');
const javaHomes = [];

if (releaseBuild) {
  const localAppData = process.env.LOCALAPPDATA ||
    path.join(process.env.USERPROFILE || '', 'AppData', 'Local');
  const signingProperties = path.join(localAppData, 'FilmX-Android', 'signing.properties');
  if (!fs.existsSync(signingProperties)) {
    throw new Error(`Release signing is not configured. Expected ${signingProperties}`);
  }
}

if (fs.existsSync(toolsDir)) {
  for (const entry of fs.readdirSync(toolsDir, { withFileTypes: true })) {
    if (entry.isDirectory() && /^jdk-17/.test(entry.name)) {
      javaHomes.push(path.join(toolsDir, entry.name));
    }
  }
}

if (process.env.JAVA_HOME) javaHomes.push(process.env.JAVA_HOME);
javaHomes.push(studioJbr);

function findJavaHome() {
  for (const home of javaHomes) {
    const java = path.join(home, 'bin', 'java.exe');
    if (!fs.existsSync(java)) continue;

    const result = spawnSync(java, ['-version'], { encoding: 'utf8' });
    const version = (result.stdout || '') + (result.stderr || '');
    const match = version.match(/version "(\d+)/i);
    if (result.status === 0 && match && Number(match[1]) >= 17) return home;
  }

  throw new Error('Java 17 or later was not found. Install JDK 17 or set JAVA_HOME to a compatible JDK.');
}

const env = Object.assign({}, process.env);
env.JAVA_HOME = findJavaHome();
env.PATH = path.join(env.JAVA_HOME, 'bin') + path.delimiter + (env.PATH || '');
console.log(`Building with JAVA_HOME=${env.JAVA_HOME}`);

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run('npm.cmd', ['run', 'android:sync'], projectDir);
const gradleFile = path.join(projectDir, 'android', 'app', 'build.gradle');
const gradleSource = fs.readFileSync(gradleFile, 'utf8');
const versionBlock = flavor === 'Tv'
  ? gradleSource.match(/\btv\s*\{([\s\S]*?)\n\s*\}/)
  : gradleSource.match(/\bdefaultConfig\s*\{([\s\S]*?)\n\s*\}/);
const versionMatch = versionBlock && versionBlock[1].match(/versionName\s+"([^"]+)"/);
if (!versionMatch) throw new Error(`Could not determine the ${flavor} app version from ${gradleFile}`);

const nativeIndex = path.join(projectDir, 'android', 'app', 'src', 'main', 'assets', 'public', 'index.html');
const nativeIndexSource = fs.readFileSync(nativeIndex, 'utf8');
const contextMarker = '<!-- FILMX_NATIVE_APP_CONTEXT -->';
if (!nativeIndexSource.includes(contextMarker)) {
  throw new Error(`Could not find the native app context marker in ${nativeIndex}`);
}
const appContext = {
  client: flavor === 'Tv' ? 'android-tv' : 'android',
  version: versionMatch[1]
};
fs.writeFileSync(nativeIndex, nativeIndexSource.replace(
  contextMarker,
  `<script>window.FMX_APP_CONTEXT=${JSON.stringify(appContext)};</script>`
));
const buildType = releaseBuild ? 'Release' : 'Debug';
run(path.join(projectDir, 'android', 'gradlew.bat'),
  ['assemble' + flavor + buildType], path.join(projectDir, 'android'));
