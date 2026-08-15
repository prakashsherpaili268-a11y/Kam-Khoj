// server.js
// Sau-Khalti Labor Marketplace - Backend Server
// Simple Express + SQLite app. Run with: npm install && npm start

const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Database setup ----------
const db = new Database(path.join(__dirname, 'data.db'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('worker','employer')),
  skill TEXT,
  location TEXT,
  rate TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employer_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  budget TEXT,
  description TEXT,
  status TEXT DEFAULT 'open' CHECK(status IN ('open','assigned','completed','cancelled')),
  assigned_worker_id INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(employer_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL,
  worker_id INTEGER NOT NULL,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(job_id) REFERENCES jobs(id),
  FOREIGN KEY(worker_id) REFERENCES users(id),
  UNIQUE(job_id, worker_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL,
  from_user_id INTEGER NOT NULL,
  to_user_id INTEGER NOT NULL,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// ---------- Helpers ----------
function makeToken() {
  return crypto.randomBytes(24).toString('hex');
}

function authMiddleware(req, res, next) {
  const token = req.headers['authorization']?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Login chahincha (not logged in)' });
  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return res.status(401).json({ error: 'Session expired, feri login garnus' });
  const user = db.prepare('SELECT id, name, phone, role, skill, location, rate FROM users WHERE id = ?').get(session.user_id);
  if (!user) return res.status(401).json({ error: 'User fela parena' });
  req.user = user;
  next();
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Auth routes ----------
app.post('/api/register', (req, res) => {
  const { name, phone, password, role, skill, location, rate } = req.body;
  if (!name || !phone || !password || !role) {
    return res.status(400).json({ error: 'Sabai required field bharnus' });
  }
  if (!['worker', 'employer'].includes(role)) {
    return res.status(400).json({ error: 'Role galat cha' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE phone = ?').get(phone);
  if (existing) return res.status(400).json({ error: 'Yo phone number pahile नै registered cha' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare(
    'INSERT INTO users (name, phone, password_hash, role, skill, location, rate) VALUES (?,?,?,?,?,?,?)'
  ).run(name, phone, hash, role, skill || null, location || null, rate || null);

  const token = makeToken();
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?,?)').run(token, info.lastInsertRowid);
  const user = db.prepare('SELECT id, name, phone, role, skill, location, rate FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.json({ token, user });
});

app.post('/api/login', (req, res) => {
  const { phone, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(400).json({ error: 'Phone ya password galat cha' });
  }
  const token = makeToken();
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?,?)').run(token, user.id);
  delete user.password_hash;
  res.json({ token, user });
});

app.post('/api/logout', authMiddleware, (req, res) => {
  const token = req.headers['authorization']?.replace('Bearer ', '');
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.get('/api/me', authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

// ---------- Job routes ----------
// Browse/search jobs (workers use this)
app.get('/api/jobs', (req, res) => {
  const { category, location, status } = req.query;
  let query = 'SELECT jobs.*, users.name as employer_name, users.phone as employer_phone FROM jobs JOIN users ON jobs.employer_id = users.id WHERE 1=1';
  const params = [];
  if (category) { query += ' AND jobs.category LIKE ?'; params.push(`%${category}%`); }
  if (location) { query += ' AND jobs.location LIKE ?'; params.push(`%${location}%`); }
  query += status ? ' AND jobs.status = ?' : " AND jobs.status = 'open'";
  if (status) params.push(status);
  query += ' ORDER BY jobs.created_at DESC';
  const jobs = db.prepare(query).all(...params);
  res.json({ jobs });
});

// Post a new job (employer only)
app.post('/api/jobs', authMiddleware, (req, res) => {
  if (req.user.role !== 'employer') return res.status(403).json({ error: 'Employer matra job post garna sakcha' });
  const { title, category, location, budget, description } = req.body;
  if (!title || !category || !location) return res.status(400).json({ error: 'Title, category, ra location chahincha' });
  const info = db.prepare(
    'INSERT INTO jobs (employer_id, title, category, location, budget, description) VALUES (?,?,?,?,?,?)'
  ).run(req.user.id, title, category, location, budget || null, description || null);
  res.json({ job: db.prepare('SELECT * FROM jobs WHERE id = ?').get(info.lastInsertRowid) });
});

// Employer: view jobs they posted
app.get('/api/my-jobs', authMiddleware, (req, res) => {
  if (req.user.role !== 'employer') return res.status(403).json({ error: 'Employer matra herna sakcha' });
  const jobs = db.prepare('SELECT * FROM jobs WHERE employer_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json({ jobs });
});

// Worker applies to a job
app.post('/api/jobs/:id/apply', authMiddleware, (req, res) => {
  if (req.user.role !== 'worker') return res.status(403).json({ error: 'Worker matra apply garna sakcha' });
  const jobId = req.params.id;
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
  if (!job) return res.status(404).json({ error: 'Job fela parena' });
  if (job.status !== 'open') return res.status(400).json({ error: 'Yo job aba khulla chaina' });
  try {
    db.prepare('INSERT INTO applications (job_id, worker_id) VALUES (?,?)').run(jobId, req.user.id);
  } catch (e) {
    return res.status(400).json({ error: 'Timile pahile नै apply gareko chau' });
  }
  res.json({ ok: true });
});

// Employer: view applicants for their job
app.get('/api/jobs/:id/applications', authMiddleware, (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job || job.employer_id !== req.user.id) return res.status(403).json({ error: 'Access छैन' });
  const apps = db.prepare(`
    SELECT applications.*, users.name, users.phone, users.skill, users.location, users.rate
    FROM applications JOIN users ON applications.worker_id = users.id
    WHERE job_id = ?`).all(req.params.id);
  res.json({ applications: apps });
});

// Employer: accept a worker for the job
app.post('/api/jobs/:id/accept/:workerId', authMiddleware, (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job || job.employer_id !== req.user.id) return res.status(403).json({ error: 'Access छैन' });
  db.prepare("UPDATE jobs SET status = 'assigned', assigned_worker_id = ? WHERE id = ?").run(req.params.workerId, req.params.id);
  db.prepare("UPDATE applications SET status = 'accepted' WHERE job_id = ? AND worker_id = ?").run(req.params.id, req.params.workerId);
  db.prepare("UPDATE applications SET status = 'rejected' WHERE job_id = ? AND worker_id != ?").run(req.params.id, req.params.workerId);
  res.json({ ok: true });
});

// Mark job completed
app.post('/api/jobs/:id/complete', authMiddleware, (req, res) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job || job.employer_id !== req.user.id) return res.status(403).json({ error: 'Access छैन' });
  db.prepare("UPDATE jobs SET status = 'completed' WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// Worker: view their applications
app.get('/api/my-applications', authMiddleware, (req, res) => {
  if (req.user.role !== 'worker') return res.status(403).json({ error: 'Worker matra herna sakcha' });
  const apps = db.prepare(`
    SELECT applications.*, jobs.title, jobs.category, jobs.location, jobs.budget, jobs.status as job_status,
           users.name as employer_name, users.phone as employer_phone
    FROM applications
    JOIN jobs ON applications.job_id = jobs.id
    JOIN users ON jobs.employer_id = users.id
    WHERE applications.worker_id = ?
    ORDER BY applications.created_at DESC`).all(req.user.id);
  res.json({ applications: apps });
});

// Review after job completion
app.post('/api/jobs/:id/review', authMiddleware, (req, res) => {
  const { to_user_id, rating, comment } = req.body;
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job fela parena' });
  db.prepare('INSERT INTO reviews (job_id, from_user_id, to_user_id, rating, comment) VALUES (?,?,?,?,?)')
    .run(req.params.id, req.user.id, to_user_id, rating, comment || null);
  res.json({ ok: true });
});

// Get a worker's public profile + reviews
app.get('/api/workers/:id', (req, res) => {
  const worker = db.prepare('SELECT id, name, skill, location, rate FROM users WHERE id = ? AND role = "worker"').get(req.params.id);
  if (!worker) return res.status(404).json({ error: 'Worker fela parena' });
  const reviews = db.prepare('SELECT rating, comment, created_at FROM reviews WHERE to_user_id = ?').all(req.params.id);
  const avgRating = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null;
  res.json({ worker, reviews, avgRating });
});

app.listen(PORT, () => {
  console.log(`Sau-Khalti server chaldai cha: http://localhost:${PORT}`);
});
