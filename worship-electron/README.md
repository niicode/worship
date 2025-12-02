# Worship Control (Electron)

Lightweight worship projection: operator + output windows, offline SQLite, songs, media, and local Bibles. This repo is set up to bundle a local KJV (or other `Bible-*` folders) and build a Windows installer.

## Prerequisites
- Node 20+ (same version for dev and packaging)
- npm
- For Windows build: run on Windows, or use a Windows VM/host with node-gyp tooling for `better-sqlite3`.

## Project layout
- `electron/` – main process (windows, IPC, DB import)
- `src/` – React operator/output UI
- `Bible-kjv/` – per-book JSON (kept here to auto-import/bundle)
- `scripts/prepare-local-bibles.js` – convert Scrollmapper-style JSON into `Bible-<abbr>/` folders

## Developing (mac or windows)
```bash
cd worship-electron
npm install
npm run start   # builds renderer then launches Electron
```
Use the “Load Local Bibles” button in the Bible card to import `Bible-kjv` (or any `Bible-*` folder) into the local DB.

## Building a Windows installer
Run on a Windows machine for best results:
```bash
cd worship-electron
npm install
npm run dist
```
Output: `worship-electron/dist/` will contain an `.exe` (NSIS one-click installer).

## What to copy to your Windows PC
Copy the entire `worship-electron` folder (including `Bible-kjv`) to the Windows machine, then:
```bash
cd worship-electron
npm install
npm run dist
```
Install using the generated `.exe`.

## Adding more Bibles
1) Obtain a per-translation JSON (Scrollmapper/getbible format: array of `{ name, chapters: [...] }`).
2) Run the converter to generate per-book folders:
```bash
node scripts/prepare-local-bibles.js /path/to/json/files
```
3) You’ll get `Bible-<abbr>/` folders in the project root. Keep the ones you want.
4) Restart the app and click “Load Local Bibles” to import them; they will also bundle if present during `npm run dist`.

## Using in the app
- Bibles: select Version → Book → Chapter, then Send/Add verses.
- Media: import images, set as background or fullscreen.
- Playlist: build service flow, save/load plans.
- Output: auto-targets external display fullscreen.

## Notes
- Downloads are disabled; rely on local `Bible-*` folders or Import JSON.
- If you change Bibles, click “Load Local Bibles” to refresh the DB.
