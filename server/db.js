import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');

import fs from 'fs';
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'zeiterfassung.db'));

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Schema ─────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    client TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    daily_rate REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    activity TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    duration_hours REAL NOT NULL,
    description TEXT DEFAULT '',
    billed INTEGER DEFAULT 0,
    billed_at TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// ─── Prepared statements ────────────────────────────────────────────────────

// Users
export const findUser = db.prepare('SELECT * FROM users WHERE username = ?');
export const createUser = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
export const countUsers = db.prepare('SELECT COUNT(*) as count FROM users');

// Projects
export const getAllProjects = () => {
  const projects = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
  const actStmt = db.prepare('SELECT name, daily_rate as dailyRate FROM activities WHERE project_id = ?');
  return projects.map((p) => ({ ...p, activities: actStmt.all(p.id) }));
};

export const getProject = (id) => {
  const p = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!p) return null;
  p.activities = db.prepare('SELECT name, daily_rate as dailyRate FROM activities WHERE project_id = ?').all(id);
  return p;
};

export const insertProject = db.transaction((project) => {
  db.prepare('INSERT INTO projects (id, name, client) VALUES (?, ?, ?)').run(project.id, project.name, project.client);
  const actStmt = db.prepare('INSERT INTO activities (project_id, name, daily_rate) VALUES (?, ?, ?)');
  for (const a of project.activities) {
    actStmt.run(project.id, a.name, a.dailyRate);
  }
});

export const updateProject = db.transaction((project) => {
  db.prepare('UPDATE projects SET name = ?, client = ? WHERE id = ?').run(project.name, project.client, project.id);
  db.prepare('DELETE FROM activities WHERE project_id = ?').run(project.id);
  const actStmt = db.prepare('INSERT INTO activities (project_id, name, daily_rate) VALUES (?, ?, ?)');
  for (const a of project.activities) {
    actStmt.run(project.id, a.name, a.dailyRate);
  }
});

export const deleteProject = db.transaction((id) => {
  db.prepare('DELETE FROM entries WHERE project_id = ?').run(id);
  db.prepare('DELETE FROM activities WHERE project_id = ?').run(id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
});

// Entries
export const getAllEntries = () =>
  db.prepare('SELECT id, project_id as projectId, activity, date, start_time as startTime, end_time as endTime, duration_hours as durationHours, description, billed, billed_at as billedAt, created_at as createdAt FROM entries ORDER BY date DESC, start_time DESC').all();

export const insertEntry = db.prepare(
  'INSERT INTO entries (id, project_id, activity, date, start_time, end_time, duration_hours, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);

export const updateEntry = (entry) => {
  // Don't allow editing billed entries
  const existing = db.prepare('SELECT billed FROM entries WHERE id = ?').get(entry.id);
  if (existing?.billed) throw new Error('Abgerechnete Einträge können nicht bearbeitet werden.');
  db.prepare('UPDATE entries SET project_id = ?, activity = ?, date = ?, start_time = ?, end_time = ?, duration_hours = ?, description = ? WHERE id = ?')
    .run(entry.projectId, entry.activity, entry.date, entry.startTime, entry.endTime, entry.durationHours, entry.description, entry.id);
};

export const deleteEntry = (id) => {
  const existing = db.prepare('SELECT billed FROM entries WHERE id = ?').get(id);
  if (existing?.billed) throw new Error('Abgerechnete Einträge können nicht gelöscht werden.');
  db.prepare('DELETE FROM entries WHERE id = ?').run(id);
};

export const markEntriesBilled = db.transaction((ids) => {
  const stmt = db.prepare("UPDATE entries SET billed = 1, billed_at = datetime('now') WHERE id = ? AND billed = 0");
  let count = 0;
  for (const id of ids) {
    const r = stmt.run(id);
    count += r.changes;
  }
  return count;
});

export const markEntriesUnbilled = db.transaction((ids) => {
  const stmt = db.prepare('UPDATE entries SET billed = 0, billed_at = NULL WHERE id = ?');
  let count = 0;
  for (const id of ids) {
    const r = stmt.run(id);
    count += r.changes;
  }
  return count;
});

// Backup
export const exportAll = () => ({
  projects: getAllProjects(),
  entries: getAllEntries(),
  exportedAt: new Date().toISOString(),
});

export const importAll = db.transaction((data) => {
  // Clear existing data
  db.prepare('DELETE FROM entries').run();
  db.prepare('DELETE FROM activities').run();
  db.prepare('DELETE FROM projects').run();

  // Import projects
  for (const p of data.projects) {
    db.prepare('INSERT INTO projects (id, name, client) VALUES (?, ?, ?)').run(p.id, p.name, p.client);
    const actStmt = db.prepare('INSERT INTO activities (project_id, name, daily_rate) VALUES (?, ?, ?)');
    for (const a of p.activities) {
      actStmt.run(p.id, a.name, a.dailyRate);
    }
  }

  // Import entries
  const entryStmt = db.prepare('INSERT INTO entries (id, project_id, activity, date, start_time, end_time, duration_hours, description, billed, billed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const e of data.entries) {
    entryStmt.run(e.id, e.projectId, e.activity, e.date, e.startTime, e.endTime, e.durationHours, e.description || '', e.billed ? 1 : 0, e.billedAt || null);
  }
});

export default db;
