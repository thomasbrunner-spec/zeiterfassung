import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import * as db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET ist nicht gesetzt. Bitte in .env eintragen (z.B. openssl rand -hex 32).');
  process.exit(1);
}
const TOKEN_EXPIRY = '7d';

app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: true, credentials: true }));

// ─── Auth Middleware ─────────────────────────────────────────────────────────
function auth(req, res, next) {
  const token = req.cookies.token || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Sitzung abgelaufen.' });
  }
}

// ─── Auth Routes ─────────────────────────────────────────────────────────────
app.post('/api/auth/setup', (req, res) => {
  const { count } = db.countUsers.get();
  if (count > 0) return res.status(400).json({ error: 'Benutzer existiert bereits.' });
  const { username, password } = req.body;
  if (!username || !password || password.length < 6) {
    return res.status(400).json({ error: 'Benutzername und Passwort (min. 6 Zeichen) erforderlich.' });
  }
  const hash = bcrypt.hashSync(password, 10);
  db.createUser.run(username, hash);
  res.json({ ok: true });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.findUser.get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Benutzername oder Passwort falsch.' });
  }
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.json({ user: { id: user.id, username: user.username } });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/auth/me', auth, (req, res) => {
  res.json({ user: req.user });
});

app.get('/api/auth/status', (req, res) => {
  const { count } = db.countUsers.get();
  res.json({ needsSetup: count === 0 });
});

// ─── Project Routes ──────────────────────────────────────────────────────────
app.get('/api/projects', auth, (req, res) => {
  res.json(db.getAllProjects());
});

app.post('/api/projects', auth, (req, res) => {
  try {
    const id = crypto.randomUUID();
    db.insertProject({ ...req.body, id });
    res.json(db.getProject(id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/projects/:id', auth, (req, res) => {
  try {
    db.updateProject({ ...req.body, id: req.params.id });
    res.json(db.getProject(req.params.id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', auth, (req, res) => {
  try {
    db.deleteProject(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Entry Routes ────────────────────────────────────────────────────────────
app.get('/api/entries', auth, (req, res) => {
  res.json(db.getAllEntries());
});

app.post('/api/entries', auth, (req, res) => {
  try {
    const id = crypto.randomUUID();
    const e = req.body;
    db.insertEntry.run(id, e.projectId, e.activity, e.date, e.startTime, e.endTime, e.durationHours, e.description || '');
    res.json({ id, ...e, billed: false });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/entries/:id', auth, (req, res) => {
  try {
    db.updateEntry({ ...req.body, id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/entries/:id', auth, (req, res) => {
  try {
    db.deleteEntry(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Billing Routes ──────────────────────────────────────────────────────────
app.post('/api/entries/mark-billed', auth, (req, res) => {
  try {
    const count = db.markEntriesBilled(req.body.ids);
    res.json({ count });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/entries/mark-unbilled', auth, (req, res) => {
  try {
    const count = db.markEntriesUnbilled(req.body.ids);
    res.json({ count });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Backup Routes ───────────────────────────────────────────────────────────
app.get('/api/backup/export', auth, (req, res) => {
  res.json(db.exportAll());
});

app.post('/api/backup/import', auth, (req, res) => {
  try {
    db.importAll(req.body);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─── Serve Frontend ──────────────────────────────────────────────────────────
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Zeiterfassung läuft auf Port ${PORT}`);
  const { count } = db.countUsers.get();
  if (count === 0) {
    console.log('Kein Benutzer vorhanden – beim ersten Aufruf wird ein Setup-Formular angezeigt.');
  }
});
