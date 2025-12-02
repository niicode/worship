const path = require('path');
const { app, BrowserWindow, ipcMain, dialog, screen } = require('electron');
const fs = require('fs');
const https = require('https');
const { initDb } = require('./db');

// ----------------------
// Globals / Shared State
// ----------------------

let operatorWindow;
let outputWindow;
let dbApi;
let mediaDir;
let importLocalBibles;

const projectRoot = path.join(__dirname, '..');

// Output window shared state
let outputState = {
  mode: 'black', // black | live
  title: 'Welcome',
  body: 'Ready to go live',
  background:
    'radial-gradient(circle at 25% 20%, rgba(124, 93, 255, 0.12), transparent 30%), radial-gradient(circle at 80% 0%, rgba(76, 194, 255, 0.18), transparent 25%), #05080e',
  alert: null,
};

// ----------------------
/**
 * Scan for local Bible folders named bible-XXX and import them.
 * Expected format: folder containing JSON files shaped like:
 * { book, chapters: [{ chapter, verses: [{ verse, text }] }] }
 */
const buildLocalBibleImporter = () => {
  return () => {
    try {
      const versions = dbApi.listVersions();
      const existingAbbrs = new Set(versions.map((v) => v.abbr));
      const parentRoot = path.resolve(projectRoot, '..');
      const cwdRoot = process.cwd();
      const candidateRoots = new Set([projectRoot, parentRoot, cwdRoot, app.getAppPath(), process.resourcesPath]);
      let imported = [];

      candidateRoots.forEach((root) => {
        if (!fs.existsSync(root)) return;

        const entries = fs
          .readdirSync(root, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name.toLowerCase().startsWith('bible-'));

        entries.forEach((entry) => {
          const folder = path.join(root, entry.name);
          const suffix = entry.name.slice(6) || 'LOCAL';
          const abbr = suffix.toUpperCase();
          const name = `${abbr} (Local)`;

          const existingCount = dbApi.verseCount?.(abbr) || 0;
          if (existingAbbrs.has(abbr) && existingCount >= 1000) return;

          const files = fs
            .readdirSync(folder)
            .filter(
              (f) =>
                f.toLowerCase().endsWith('.json') &&
                !/^books\.json$/i.test(f) &&
                !/^license/i.test(f) &&
                !/^readme/i.test(f)
            );

          let verses = [];

          files.forEach((file) => {
            try {
              const raw = fs.readFileSync(path.join(folder, file), 'utf8');
              const parsed = JSON.parse(raw);
              const bookName = parsed.book || path.basename(file, '.json');
              (parsed.chapters || []).forEach((ch) => {
                const chapterNum = Number(ch.chapter);
                (ch.verses || []).forEach((v) => {
                  verses.push({
                    book: bookName,
                    chapter: chapterNum,
                    verse: Number(v.verse),
                    text: v.text,
                  });
                });
              });
            } catch (err) {
              console.warn('Failed to read local Bible file', file, err.message);
            }
          });

          if (verses.length && existingCount < 1000) {
            dbApi.importBibleVersion({ name, abbr, verses });
            console.log(`Imported local Bible "${name}" (${verses.length} verses)`);
            existingAbbrs.add(abbr);
            imported.push({ name, abbr, count: verses.length });
          }
        });
      });

      return imported;
    } catch (err) {
      console.warn('Local Bible import skipped:', err.message);
      return [];
    }
  };
};

// ----------------------
// Window Creation
// ----------------------

const createWindows = () => {
  const displays = screen.getAllDisplays();
  const externalDisplay =
    displays.find((d) => (!d.bounds.x && !d.bounds.y ? false : !d.internal)) ||
    displays.find((d) => !d.internal);
  const targetDisplay = externalDisplay || screen.getPrimaryDisplay();

  operatorWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Worship Control',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  outputWindow = new BrowserWindow({
    x: targetDisplay.bounds.x,
    y: targetDisplay.bounds.y,
    width: targetDisplay.workArea.width,
    height: targetDisplay.workArea.height,
    title: 'Worship Output',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const distIndex = path.join(__dirname, '../dist/index.html');
  if (!fs.existsSync(distIndex)) {
    console.error('dist/index.html not found. Run "npm run build" first.');
    app.quit();
    return;
  }

  const rendererUrl = `file://${distIndex}`;

  operatorWindow.loadURL(`${rendererUrl}#/operator`);
  outputWindow.loadURL(`${rendererUrl}#/output`);

  // Uncomment if you want devtools:
  // operatorWindow.webContents.openDevTools({ mode: 'detach' });
};

// ----------------------
// IPC Setup
// ----------------------

const setupIpcHandlers = () => {
  // --- Songs & Bible base DB APIs ---
  ipcMain.handle('db:searchSongs', (_event, term) => dbApi.searchSongs(term));
  ipcMain.handle('db:getSongSections', (_event, songId) => dbApi.getSongSections(songId));
  ipcMain.handle('db:addSong', (_event, payload) => dbApi.addSong(payload));

  ipcMain.handle('db:listVersions', () => dbApi.listVersions());
  ipcMain.handle('db:searchVerses', (_event, payload) =>
    dbApi.searchVerses(payload?.query, payload?.abbr)
  );
  ipcMain.handle('db:listBooks', (_event, abbr) => dbApi.listBooks(abbr));
  ipcMain.handle('db:listChapters', (_event, payload) => dbApi.listChapters(payload));
  ipcMain.handle('db:getChapterVerses', (_event, payload) => dbApi.getChapterVerses(payload));
  ipcMain.handle('db:getVerseRange', (_event, payload) => dbApi.getVerseRange(payload));

  // --- Bible Import / Download ---

  // Import a single JSON file from disk
  ipcMain.handle('bible:importLocalJson', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths.length) return { canceled: true };

    const filePath = result.filePaths[0];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);

    // expected: { name, abbr, verses: [{ book, chapter, verse, text }] } or array of verses
    const payload = Array.isArray(parsed)
      ? { name: 'Imported', abbr: 'IMP', verses: parsed }
      : parsed;

    return dbApi.importBibleVersion(payload);
  });

  // Import all local bibles from bible-* folders
  ipcMain.handle('bible:importLocalFolders', async () => importLocalBibles?.() || []);

  // --- Services / Plans ---

  ipcMain.handle('services:save', (_event, payload) => dbApi.saveService(payload));
  ipcMain.handle('services:load', (_event, name) => dbApi.loadService(name));
  ipcMain.handle('services:list', () => dbApi.listServices());
  ipcMain.handle('services:delete', (_event, name) => dbApi.deleteService(name));

  // Aliases for plan:* to reuse same services functions
  ipcMain.handle('plan:list', () => dbApi.listServices());
  ipcMain.handle('plan:save', (_event, payload) => dbApi.saveService(payload));
  ipcMain.handle('plan:load', (_event, name) => dbApi.loadService(name));
  ipcMain.handle('plan:delete', (_event, name) => dbApi.deleteService(name));

  // --- Media ---

  ipcMain.handle('media:list', () => dbApi.listMedia());

  ipcMain.handle('media:pickImport', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Media Files',
          extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'webm', 'mov', 'avi'],
        },
        { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] },
        { name: 'Videos', extensions: ['mp4', 'webm', 'mov', 'avi'] },
      ],
    });

    if (result.canceled || !result.filePaths.length) return dbApi.listMedia();

    const items = [];
    result.filePaths.forEach((filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      const base = path.basename(filePath, ext);
      const dest = path.join(mediaDir, path.basename(filePath));
      const isVideo = ['.mp4', '.webm', '.mov', '.avi'].includes(ext);

      try {
        fs.copyFileSync(filePath, dest);
        items.push({
          title: base,
          path: dest,
          type: isVideo ? 'Video' : 'Image',
        });
      } catch (err) {
        console.error('Failed to import media', err);
      }
    });

    if (items.length) {
      dbApi.addMediaItems(items);
    }

    return dbApi.listMedia();
  });

  // --- Output state sync ---

  ipcMain.on('set-output-state', (_event, partial) => {
    outputState = { ...outputState, ...partial };
    if (outputWindow) {
      outputWindow.webContents.send('output-state', outputState);
    }
  });

  ipcMain.handle('get-output-state', async () => outputState);
};

// ----------------------
// App Lifecycle
// ----------------------

app.whenReady().then(() => {
  // Initialize DB
  const dbPath = path.join(app.getPath('userData'), 'worship.db');
  dbApi = initDb(dbPath);

  // Ensure media directory
  mediaDir = path.join(app.getPath('userData'), 'media');
  if (!fs.existsSync(mediaDir)) {
    fs.mkdirSync(mediaDir, { recursive: true });
  }

  // Prepare local Bible importer (bible-* folders)
  importLocalBibles = buildLocalBibleImporter();
  importLocalBibles();

  // Create windows and IPC handlers
  createWindows();
  setupIpcHandlers();

  // macOS specific: recreate window on dock click if none exists
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindows();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
