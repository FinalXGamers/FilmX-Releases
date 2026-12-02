# FilmX desktop app

The FilmX desktop app bundles the FilmX interface and FilmX logo in a native installer. Catalog data, feedback delivery, and streaming require an internet connection.

## Downloads

- Windows x64: NSIS installer
- macOS: universal Intel and Apple Silicon DMG (not signed or notarized)
- Linux x64: AppImage

The desktop app source and bundled interface are in this folder. To refresh `site` from the sibling `FilmX` website folder, run `npm.cmd run sync-site` before committing. Choose **Actions → Build FilmX desktop apps → Run workflow** to build and publish installers to GitHub Releases. Enter the version in `package.json`.
