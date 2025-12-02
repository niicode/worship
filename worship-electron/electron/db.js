const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function seed(db) {
  const insertSong = db.prepare(
    `INSERT INTO songs (title, author, ccli, tags) VALUES (@title, @author, @ccli, @tags)`
  );
  const insertSection = db.prepare(
    `INSERT INTO song_sections (song_id, type, section_order, lyrics) VALUES (@song_id, @type, @section_order, @lyrics)`
  );
  const insertVersion = db.prepare(
    `INSERT INTO bible_versions (name, abbr) VALUES (@name, @abbr)`
  );

  const seedSongs = [
    {
      title: 'Amazing Grace',
      author: 'John Newton',
      ccli: '22025',
      tags: 'hymn,grace',
      sections: [
        {
          type: 'Verse',
          order: 1,
          lyrics:
            'Amazing grace! How sweet the sound\nThat saved a wretch like me!\nI once was lost, but now am found;\nWas blind, but now I see.',
        },
        {
          type: 'Verse',
          order: 2,
          lyrics:
            '\'Twas grace that taught my heart to fear,\nAnd grace my fears relieved;\nHow precious did that grace appear\nThe hour I first believed!',
        },
        {
          type: 'Chorus',
          order: 3,
          lyrics: 'I once was lost, but now am found;\nWas blind, but now I see.',
        },
      ],
    },
    {
      title: 'How Great Thou Art',
      author: 'Stuart K. Hine',
      ccli: '14181',
      tags: 'hymn,greatness',
      sections: [
        {
          type: 'Verse',
          order: 1,
          lyrics:
            'O Lord my God! When I in awesome wonder\nConsider all the works Thy hand hath made,\nI see the stars, I hear the rolling thunder,\nThy power throughout the universe displayed.',
        },
        {
          type: 'Chorus',
          order: 2,
          lyrics:
            'Then sings my soul, my Savior God, to Thee;\nHow great Thou art, how great Thou art!',
        },
      ],
    },
    {
      title: 'Goodness of God',
      author: 'Bethel Music',
      ccli: '7117726',
      tags: 'worship,goodness',
      sections: [
        {
          type: 'Verse',
          order: 1,
          lyrics:
            'I love You, Lord\nOh your mercy never fails me\nAll my days I\'ve been held in Your hands\nFrom the moment that I wake up\nUntil I lay my head\nOh I will sing of the goodness of God',
        },
        {
          type: 'Chorus',
          order: 2,
          lyrics:
            'And all my life You have been faithful\nAnd all my life You have been so, so good\nWith every breath that I am able\nOh I will sing of the goodness of God',
        },
      ],
    },
  ];

  const seedBible = {
    version: { name: 'King James Version', abbr: 'KJV' },
    verses: [
      { book: 'John', chapter: 3, verse: 16, text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.' },
      { book: 'Psalm', chapter: 23, verse: 1, text: 'The LORD is my shepherd; I shall not want.' },
      { book: 'Psalm', chapter: 23, verse: 2, text: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.' },
      { book: 'Psalm', chapter: 23, verse: 3, text: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name\'s sake.' },
    ],
  };

  db.transaction(() => {
    seedSongs.forEach((song) => {
      const songId = insertSong.run(song).lastInsertRowid;
      song.sections.forEach((section) => {
        insertSection.run({
          song_id: songId,
          type: section.type,
          section_order: section.order,
          lyrics: section.lyrics,
        });
      });
    });

    const versionId = insertVersion.run(seedBible.version).lastInsertRowid;
    seedBible.verses.forEach((v) => {
      insertVerse.run({
        ...v,
        search_text: `${v.book} ${v.chapter}:${v.verse} ${v.text}`.toLowerCase(),
        version_id: versionId,
      });
    });
  })();
}

function initDb(dbPath) {
  ensureDir(dbPath);
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS songs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT,
      ccli TEXT,
      tags TEXT
    );
    CREATE TABLE IF NOT EXISTS song_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      song_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      section_order INTEGER NOT NULL,
      lyrics TEXT NOT NULL,
      FOREIGN KEY(song_id) REFERENCES songs(id)
    );
    CREATE INDEX IF NOT EXISTS idx_song_title ON songs(title);
    CREATE INDEX IF NOT EXISTS idx_song_section_song ON song_sections(song_id, section_order);

    CREATE TABLE IF NOT EXISTS bible_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      abbr TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS bible_verses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book TEXT NOT NULL,
      chapter INTEGER NOT NULL,
      verse INTEGER NOT NULL,
      text TEXT NOT NULL,
      search_text TEXT NOT NULL,
      version_id INTEGER NOT NULL,
      FOREIGN KEY(version_id) REFERENCES bible_versions(id)
    );
    CREATE INDEX IF NOT EXISTS idx_bible_search ON bible_verses(search_text);
    CREATE INDEX IF NOT EXISTS idx_bible_ref ON bible_verses(book, chapter, verse);

    CREATE TABLE IF NOT EXISTS media_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      path TEXT NOT NULL,
      type TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_media_title ON media_items(title);

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_service_name ON services(name);
  `);

  const songCount = db.prepare('SELECT COUNT(*) as count FROM songs').get().count;
  if (!songCount) {
    seed(db);
  }

  const searchSongsStmt = db.prepare(
    `SELECT id, title, author, ccli FROM songs WHERE title LIKE @q ORDER BY title LIMIT 50`
  );
  const getSongSectionsStmt = db.prepare(
    `SELECT id, type, section_order, lyrics FROM song_sections WHERE song_id=@id ORDER BY section_order`
  );

  const listVersionsStmt = db.prepare(
    `SELECT id, name, abbr FROM bible_versions ORDER BY name`
  );
  const listBooksStmt = db.prepare(
    `SELECT DISTINCT book FROM bible_verses
     WHERE version_id = (SELECT id FROM bible_versions WHERE abbr=@abbr)
     ORDER BY book`
  );
  const listChaptersStmt = db.prepare(
    `SELECT DISTINCT chapter FROM bible_verses
     WHERE version_id = (SELECT id FROM bible_versions WHERE abbr=@abbr)
       AND book=@book
     ORDER BY chapter`
  );
  const getChapterVersesStmt = db.prepare(
    `SELECT verse, text
     FROM bible_verses
     WHERE version_id = (SELECT id FROM bible_versions WHERE abbr=@abbr)
       AND book=@book
       AND chapter=@chapter
     ORDER BY verse`
  );
  const searchVersesStmt = db.prepare(
    `SELECT b.id, b.book, b.chapter, b.verse, b.text, v.abbr
     FROM bible_verses b
     JOIN bible_versions v ON v.id = b.version_id
     WHERE v.abbr=@abbr AND b.search_text LIKE @q
     ORDER BY b.book, b.chapter, b.verse
     LIMIT 50`
  );
  const getVerseRangeStmt = db.prepare(
    `SELECT b.id, b.book, b.chapter, b.verse, b.text, v.abbr
     FROM bible_verses b
     JOIN bible_versions v ON v.id = b.version_id
     WHERE v.abbr=@abbr AND b.book=@book AND b.chapter=@chapter AND b.verse BETWEEN @startVerse AND @endVerse
     ORDER BY b.verse`
  );
  const countVersesByVersionStmt = db.prepare(
    `SELECT COUNT(*) as count FROM bible_verses WHERE version_id = (SELECT id FROM bible_versions WHERE abbr=@abbr)`
  );

  const insertVersion = db.prepare(
    `INSERT INTO bible_versions (name, abbr) VALUES (@name, @abbr)`
  );
  const deleteVersionByAbbr = db.prepare(`DELETE FROM bible_versions WHERE abbr=@abbr`);
  const deleteVersesByVersion = db.prepare(`
    DELETE FROM bible_verses WHERE version_id IN (SELECT id FROM bible_versions WHERE abbr=@abbr)
  `);
  const deleteVersesForChapter = db.prepare(`
    DELETE FROM bible_verses WHERE version_id = @version_id AND book=@book AND chapter=@chapter
  `);
  const findVersionByAbbr = db.prepare(`SELECT id, name, abbr FROM bible_versions WHERE abbr=@abbr`);

  const insertSong = db.prepare(
    `INSERT INTO songs (title, author, ccli, tags) VALUES (@title, @author, @ccli, @tags)`
  );
  const insertSongSection = db.prepare(
    `INSERT INTO song_sections (song_id, type, section_order, lyrics) VALUES (@song_id, @type, @section_order, @lyrics)`
  );
  const insertVerse = db.prepare(
    `INSERT INTO bible_verses (book, chapter, verse, text, search_text, version_id) VALUES (@book, @chapter, @verse, @text, @search_text, @version_id)`
  );

  return {
    searchSongs(term) {
      const q = `%${(term || '').trim()}%`;
      return searchSongsStmt.all({ q });
    },
    getSongSections(songId) {
      return getSongSectionsStmt.all({ id: songId });
    },
    listVersions() {
      return listVersionsStmt.all();
    },
    searchVerses(query, abbr = 'KJV') {
      const q = `%${(query || '').toLowerCase()}%`;
      return searchVersesStmt.all({ q, abbr });
    },
    listBooks(abbr = 'KJV') {
      return listBooksStmt.all({ abbr }).map((r) => r.book);
    },
    listChapters({ abbr = 'KJV', book }) {
      return listChaptersStmt.all({ abbr, book }).map((r) => r.chapter);
    },
    getChapterVerses({ abbr = 'KJV', book, chapter }) {
      return getChapterVersesStmt.all({ abbr, book, chapter });
    },
    getVerseRange({ book, chapter, startVerse, endVerse, abbr = 'KJV' }) {
      return getVerseRangeStmt.all({
        book,
        chapter,
        startVerse,
        endVerse: endVerse ?? startVerse,
        abbr,
      });
    },
    verseCount(abbr = 'KJV') {
      const row = countVersesByVersionStmt.get({ abbr });
      return row?.count || 0;
    },
    async importBibleVersion({ name, abbr, verses }) {
      if (!name || !abbr || !Array.isArray(verses)) {
        throw new Error('Invalid bible import payload');
      }
      db.transaction(() => {
        deleteVersesByVersion.run({ abbr });
        deleteVersionByAbbr.run({ abbr });
        const versionId = insertVersion.run({ name, abbr }).lastInsertRowid;
        verses.forEach((v) => {
          insertVerse.run({
            book: v.book,
            chapter: v.chapter,
            verse: v.verse,
            text: v.text,
            search_text: `${v.book} ${v.chapter}:${v.verse} ${v.text}`.toLowerCase(),
            version_id: versionId,
          });
        });
      })();
      return { success: true, count: verses.length, version: { name, abbr } };
    },
    async importBibleChapter({ name, abbr, book, chapter, verses }) {
      if (!abbr || !book || !chapter || !Array.isArray(verses)) {
        throw new Error('Invalid bible chapter payload');
      }
      db.transaction(() => {
        let version = findVersionByAbbr.get({ abbr });
        if (!version) {
          const versionId = insertVersion.run({ name: name || abbr, abbr }).lastInsertRowid;
          version = { id: versionId };
        }
        deleteVersesForChapter.run({ version_id: version.id, book, chapter });
        verses.forEach((v) => {
          insertVerse.run({
            book,
            chapter,
            verse: v.verse,
            text: v.text,
            search_text: `${book} ${chapter}:${v.verse} ${v.text}`.toLowerCase(),
            version_id: version.id,
          });
        });
      })();
      return { success: true, count: verses.length, version: { name, abbr }, book, chapter };
    },
    addSong({ title, author, ccli, tags, sections }) {
      if (!title || !Array.isArray(sections) || !sections.length) {
        throw new Error('Song requires title and at least one section');
      }
      return db.transaction(() => {
        const songId = insertSong.run({ title, author, ccli, tags }).lastInsertRowid;
        sections.forEach((s, idx) => {
          insertSongSection.run({
            song_id: songId,
            type: s.type || 'Verse',
            section_order: s.section_order ?? idx + 1,
            lyrics: s.lyrics || '',
          });
        });
        return songId;
      })();
    },
    listMedia() {
      return db
        .prepare(
          `SELECT id, title, path, type
           FROM media_items
           ORDER BY id DESC`
        )
        .all();
    },
    addMediaItems(items) {
      const insert = db.prepare(
        `INSERT INTO media_items (title, path, type) VALUES (@title, @path, @type)`
      );
      db.transaction(() => {
        items.forEach((item) => insert.run(item));
      })();
    },
    saveService({ name, playlist, background }) {
      const data = JSON.stringify({ playlist, background });
      const insert = db.prepare(`INSERT OR REPLACE INTO services (name, data) VALUES (@name, @data)`);
      insert.run({ name, data });
      return { success: true };
    },
    loadService(name) {
      const row = db.prepare(`SELECT data FROM services WHERE name=@name`).get({ name });
      if (!row) return null;
      return JSON.parse(row.data);
    },
    listServices() {
      return db.prepare(`SELECT name, created_at FROM services ORDER BY created_at DESC`).all();
    },
    deleteService(name) {
      db.prepare(`DELETE FROM services WHERE name=@name`).run({ name });
      return { success: true };
    },
  };
}

module.exports = { initDb };
