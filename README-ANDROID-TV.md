# FilmX Android TV

FilmX TV is a separate Android TV app package (`com.finalxgamers.filmxtv`) with a Leanback launcher entry and remote-focused navigation. It installs alongside the FilmX phone app.

## Install on Xiaomi TV

This applies to Xiaomi TVs running Android TV or Google TV:

1. Download the [latest FilmX TV APK](https://raw.githubusercontent.com/FinalXGamers/FilmX-Releases/main/downloads/FilmX-TV.apk) to a USB drive.
2. Connect the drive to the TV and open the APK using the TV's File Manager.
3. If prompted, allow that file manager to install unknown apps, then return and confirm installation.
4. Open **FilmX TV** from the TV's Apps list and use the D-pad/OK/Back buttons on the remote.

Settings labels differ between Xiaomi TV models and Android versions. Only enable APK installation for the file manager you use, and turn it off again after installation if desired.

Install updates over an existing FilmX TV release. Very old builds signed with the previous debug key must be uninstalled first; uninstalling can erase local app data.

## Updates

The TV app checks `app-update-tv.json` and downloads the latest APK from this repository into FilmX's private cache. Android TV still asks you to confirm installation. Keep the TV package ID, increasing version code, SHA-256 metadata, and signing key the same for future updates.

## Build from the local project

Keep the `FilmX` and `FilmX-Android` folders side by side in Downloads, install Android SDK 36, Node.js 22+, and JDK 17+, then run:

```powershell
cd "$env:USERPROFILE\Downloads\FilmX-Android"
npm.cmd install
npm.cmd run tv:release
```

The APK is staged at `..\FilmX\downloads\FilmX-TV.apk`.
