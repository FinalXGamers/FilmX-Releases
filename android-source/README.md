# FilmX Android source

This is the Capacitor project used to build the phone and Android TV APKs. Dependencies, Android SDK files, and release signing credentials are intentionally not included.

## Requirements

- Node.js 22 or later
- Android SDK Platform 36 and Android Build Tools
- JDK 17 or later
- For signed releases, the private signing configuration at `%LOCALAPPDATA%\FilmX-Android\signing.properties`

## Build from this repository

Run these commands in PowerShell from this folder:

```powershell
$env:FILMX_WEB_SOURCE = (Resolve-Path '..\website-update').Path
$env:FILMX_APK_OUTPUT_DIR = (Resolve-Path '..\downloads').Path
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
npm.cmd ci
npm.cmd run apk:release
npm.cmd run tv:release
```

The scripts synchronize the website files from `website-update`, build both signed APKs, and copy them into `downloads`. The release signing key is not stored in this repository; keep the same private key for every update so existing installations can upgrade.
