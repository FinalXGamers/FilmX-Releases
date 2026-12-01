# FilmX releases

This repository contains FilmX Android and desktop release assets. The `website-update` folder contains changed website files in their upload paths; copy them to the matching paths on the live FilmX host to publish the website changes. A GitHub commit does not update the InfinityFree-hosted site.

The website feedback relay reads its webhook from `htdocs/filmx-feedback-config.php`, beside `feedback.php`. Upload the placeholder config from `website-update/`, then replace its placeholder in InfinityFree File Manager with a newly rotated Discord webhook. The config returns 404 when opened directly, but never commit the completed config file or put the webhook in browser JavaScript. The website staging files include the updated feedback form and server-side Discord embed formatting.

Some free-host anti-bot protections return a browser-only JavaScript challenge for requests from native apps before PHP can respond. The app preserves the message and offers the live website form as a fallback; direct phone/TV delivery requires the host to exempt `feedback.php` from that challenge or the relay to run on PHP hosting that accepts app-origin POST requests.

Android updates use `app-update.json` and `app-update-tv.json` in this repository's main branch. Publish each APK release first, then update its metadata to point to that release asset. Newer app versions check for updates on launch and show an optional prompt with release notes; accepting opens the official release in the browser for manual installation.

Android 1.9.2 and TV 1.0.1 use a new private release key. Existing installs signed with the old Android debug key must be uninstalled before installing these versions; uninstalling may erase local app data. The release key and signing configuration are stored outside the repository under `%LOCALAPPDATA%\FilmX-Android`; never commit or share them. Back up the key and its configuration securely so future APKs can update in place.

Desktop installers are built and published by the **Build FilmX desktop apps** workflow in GitHub Actions.

The smaller Windows WebView installer is published by **Build small FilmX Windows app**. It uses the FilmX icon and a standard install wizard, and relies on the system WebView2 runtime instead of bundling Chromium. The Windows download is published at `desktop-v1.0.3`; the existing macOS and Linux downloads remain in `desktop-v1.0.1`.

The separate Android TV edition is published as `FilmX-TV.apk` in `tv-v*` releases. Its updater uses `app-update-tv.json`; Xiaomi TV installation instructions are in [README-ANDROID-TV.md](./README-ANDROID-TV.md).
