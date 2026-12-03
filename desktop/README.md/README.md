# FilmX desktop app

The FilmX desktop app bundles the FilmX interface and FilmX logo in a native installer. Catalog data, feedback delivery, and streaming require an internet connection.

## Downloads

- Windows x64: NSIS installer
- macOS: universal Intel and Apple Silicon DMG (not signed or notarized)
- Linux x64: AppImage

The desktop app source and bundled interface are in this folder. To refresh `site` from the sibling `FilmX` website folder, run `npm.cmd run sync-site` before committing. Choose **Actions → Build FilmX desktop apps → Run workflow** to build and publish installers to GitHub Releases. Enter the version in `package.json`.

FilmX checks the `desktop-v*` releases for a platform-specific update feed. It downloads updates into Electron's private updater cache and asks before installing/restarting; it does not put installer files in Downloads. The release must include the generated `latest.yml`, `latest-mac.yml`, or `latest-linux.yml` file alongside that platform's installer. macOS auto-updates require correctly signed app builds; the current unsigned DMG may continue to require manual installation.
