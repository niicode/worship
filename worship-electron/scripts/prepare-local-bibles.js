/**
 * Convert Scrollmapper-style single-file JSON bibles into per-book JSON folders
 * that the app auto-imports (Bible-<abbr>).
 *
 * Usage:
 *   node scripts/prepare-local-bibles.js /path/to/bible_databases/Formats/json
 *
 * Output:
 *   Creates folders at project root: Bible-<abbr> (e.g., Bible-kjv)
 *   containing <Book>.json files with shape:
 *     { book: "<Book>", chapters: [ { chapter: <num>, verses: [{ verse, text }]} ] }
 *
 * After running, restart the app and click "Load Local Bibles" (or just restart)
 * to import all generated folders into the local DB.
 */

const fs = require('fs');
const path = require('path');

const srcDir = process.argv[2] || path.resolve(__dirname, '../../bible_databases/Formats/json');
const projectRoot = path.resolve(__dirname, '..');

function parseScrollmapperJson(parsed) {
  // Handle array format: [{ name, chapters: [ [verse strings], ... ] }, ...]
  if (Array.isArray(parsed) && parsed.length && parsed[0].chapters) {
    return parsed.map((book) => ({
      name: book.name,
      chapters: (book.chapters || []).map((verses, idx) => ({
        chapter: idx + 1,
        verses: (verses || []).map((text, vIdx) => ({
          verse: vIdx + 1,
          text,
        })),
      })),
    }));
  }

  // Handle object format: { Genesis: { "1": { "1": "text", ... }, ... }, ... }
  if (!Array.isArray(parsed) && typeof parsed === 'object' && parsed) {
    return Object.entries(parsed).map(([bookName, chaptersObj]) => ({
      name: bookName,
      chapters: Object.entries(chaptersObj || {}).map(([chapter, versesObj]) => ({
        chapter: Number(chapter),
        verses: Object.entries(versesObj || {}).map(([verse, text]) => ({
          verse: Number(verse),
          text,
        })),
      })),
    }));
  }

  throw new Error('Unsupported JSON structure');
}

function writePerBook(abbr, books) {
  const folder = path.join(projectRoot, `Bible-${abbr.toLowerCase()}`);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }
  books.forEach((book) => {
    const out = {
      book: book.name,
      chapters: book.chapters,
    };
    const outPath = path.join(folder, `${book.name.replace(/\\s+/g, '')}.json`);
    fs.writeFileSync(outPath, JSON.stringify(out, null, 2), 'utf8');
  });
  return folder;
}

function run() {
  if (!fs.existsSync(srcDir)) {
    console.error(`Source directory not found: ${srcDir}`);
    process.exit(1);
  }
  const files = fs
    .readdirSync(srcDir)
    .filter((f) => f.toLowerCase().endsWith('.json') && !/^readme/i.test(f));

  if (!files.length) {
    console.error(`No JSON files found in ${srcDir}`);
    process.exit(1);
  }

  console.log(`Found ${files.length} bible JSON files in ${srcDir}`);

  files.forEach((file) => {
    const abbr = path.basename(file, '.json');
    try {
      const raw = fs.readFileSync(path.join(srcDir, file), 'utf8');
      const parsed = JSON.parse(raw);
      const books = parseScrollmapperJson(parsed);
      const folder = writePerBook(abbr, books);
      console.log(`✅ ${abbr.toUpperCase()} -> ${folder} (${books.length} books)`);
    } catch (err) {
      console.warn(`⚠️  Skipped ${file}: ${err.message}`);
    }
  });

  console.log('Done. Restart the app and click "Load Local Bibles" to import.');
}

run();
