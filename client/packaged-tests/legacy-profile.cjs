// Seed a pre-cutover Chromium profile without listening on its former port.
const { app, BrowserWindow } = require('electron');
const { DatabaseSync } = require('node:sqlite');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
app.whenReady().then(async () => {
  // On-disk format before localized event summaries; do not initialize via the current Store.
  const data = join(app.getPath('userData'), 'data');
  mkdirSync(data, { recursive: true });
  const port = Number(process.env.LEGACY_PORT);
  writeFileSync(join(data, 'config.json'), JSON.stringify({ port }));
  const db = new DatabaseSync(join(data, 'sc-master.db'));
  db.exec(`
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO settings VALUES ('lang','"en"'), ('theme','"Grey"');
    CREATE TABLE sessions (id INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, build TEXT,
      started_at TEXT, ended_at TEXT, player TEXT, player_geid TEXT, byte_offset INTEGER DEFAULT 0,
      event_count INTEGER DEFAULT 0, state TEXT, parser_version INTEGER DEFAULT 0);
    INSERT INTO sessions (id,key,event_count) VALUES (42,'expedition',1);
    CREATE TABLE events (id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES sessions(id),
      ts TEXT NOT NULL, type TEXT NOT NULL, category TEXT NOT NULL, importance INTEGER NOT NULL,
      summary TEXT NOT NULL, data TEXT NOT NULL);
    INSERT INTO events VALUES (12,42,'2025-11-01T12:00:00Z','location','travel',1,'Pre-upgrade expedition','{}');
  `);
  db.close();
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await win.loadURL('data:text/html,<meta charset=utf-8>', { baseURLForDataURL: `http://localhost:${port}/` });
  await win.webContents.executeJavaScript(`
    localStorage.setItem('cg-alert-sound', '1');
    localStorage.setItem('cg-ship-mfd-page', 'salvage');
    localStorage.setItem('cg-mandos', JSON.stringify({mode:'combate',auto:true}));
  `);
  win.webContents.session.flushStorageData();
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
