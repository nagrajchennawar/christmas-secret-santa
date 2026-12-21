import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { DatabaseSync } from 'node:sqlite';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function cookieValue(req, name) {
  const cookies = req.headers.cookie?.split(';') ?? [];
  for (const cookie of cookies) {
    const [key, ...value] = cookie.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

function cookieOptions() {
  return [
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=31536000',
    process.env.NODE_ENV === 'production' ? 'Secure' : '',
  ].filter(Boolean).join('; ');
}

function createSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      roster_locked INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO app_settings (id, roster_locked) VALUES (1, 0);

    CREATE TABLE IF NOT EXISTS participants (
      id INTEGER PRIMARY KEY,
      full_name TEXT NOT NULL,
      address TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      normalized_address TEXT NOT NULL,
      session_hash TEXT NOT NULL UNIQUE,
      recipient_id INTEGER UNIQUE REFERENCES participants(id) ON DELETE RESTRICT,
      has_spun INTEGER NOT NULL DEFAULT 0 CHECK (has_spun IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      spun_at TEXT,
      CHECK (recipient_id IS NULL OR recipient_id != id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS unique_registration
      ON participants (normalized_name, normalized_address);
  `);
}

function randomDerangement(participants) {
  const shuffled = [...participants];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(index);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function createApp({ db, adminPassword } = {}) {
  if (!db) {
    const dataDirectory = process.env.DATA_DIR ?? path.join(root, 'data');
    fs.mkdirSync(dataDirectory, { recursive: true });
    db = new DatabaseSync(path.join(dataDirectory, 'santa.sqlite'));
  }
  createSchema(db);
  const password = adminPassword ?? process.env.SANTA_ADMIN_PASSWORD;
  if (password !== undefined && password.length < 12) {
    throw new Error('SANTA_ADMIN_PASSWORD must be at least 12 characters long.');
  }
  const devPassword = password ? null : crypto.randomBytes(18).toString('base64url');
  const expectedAdminHash = hash(password ?? devPassword);
  const adminSessions = new Map();
  const app = express();

  if (!password) {
    console.warn(`SANTA_ADMIN_PASSWORD is not set. Temporary admin password: ${devPassword}`);
    console.warn('Set SANTA_ADMIN_PASSWORD before deploying; the temporary password changes on restart.');
  }

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  const getParticipant = (req) => {
    const token = cookieValue(req, 'santa_session');
    if (!token) return null;
    return db.prepare('SELECT * FROM participants WHERE session_hash = ?').get(hash(token)) ?? null;
  };

  const requireParticipant = (req, res, next) => {
    const participant = getParticipant(req);
    if (!participant) return res.status(401).json({ error: 'Please register to continue.' });
    req.participant = participant;
    return next();
  };

  const requireAdmin = (req, res, next) => {
    const token = cookieValue(req, 'santa_admin');
    const expiresAt = token ? adminSessions.get(token) : null;
    if (!expiresAt || expiresAt < Date.now()) {
      if (token) adminSessions.delete(token);
      return res.status(401).json({ error: 'Admin sign-in required.' });
    }
    return next();
  };

  app.get('/api/me', (req, res) => {
    const participant = getParticipant(req);
    const roster = participant
      ? db.prepare('SELECT id, full_name AS name FROM participants ORDER BY id').all()
      : [];
    const recipient = !participant || participant.recipient_id === null
      ? null
      : db.prepare('SELECT full_name AS name FROM participants WHERE id = ?').get(participant.recipient_id);
    res.json({
      participant: participant
        ? { id: participant.id, name: participant.full_name, hasSpun: Boolean(participant.has_spun) }
        : null,
      roster,
      recipient: recipient?.name ?? null,
      locked: Boolean(db.prepare('SELECT roster_locked FROM app_settings WHERE id = 1').get().roster_locked),
    });
  });

  app.post('/api/register', (req, res) => {
    const name = typeof req.body?.fullName === 'string' ? req.body.fullName.trim().replace(/\s+/g, ' ') : '';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim().replace(/\s+/g, ' ') : '';
    if (name.length < 2 || name.length > 100 || address.length < 8 || address.length > 300) {
      return res.status(400).json({ error: 'Enter your full name and a complete address.' });
    }
    if (db.prepare('SELECT roster_locked FROM app_settings WHERE id = 1').get().roster_locked) {
      return res.status(423).json({ error: 'The draw has started, so registrations are closed.' });
    }

    const token = crypto.randomBytes(32).toString('base64url');
    try {
      const created = db.prepare(`
        INSERT INTO participants (full_name, address, normalized_name, normalized_address, session_hash)
        VALUES (?, ?, ?, ?, ?)
      `).run(name, address, name.toLocaleLowerCase(), address.toLocaleLowerCase(), hash(token));
      res.setHeader('Set-Cookie', `santa_session=${encodeURIComponent(token)}; ${cookieOptions()}`);
      return res.status(201).json({ id: Number(created.lastInsertRowid), name });
    } catch (error) {
      if (error.code === 'ERR_SQLITE_ERROR' && /unique constraint/i.test(error.message)) {
        return res.status(409).json({ error: 'This name and address are already registered.' });
      }
      throw error;
    }
  });

  app.post('/api/spin', requireParticipant, (req, res) => {
    const spin = () => {
      db.exec('BEGIN IMMEDIATE');
      try {
      const current = db.prepare('SELECT * FROM participants WHERE id = ?').get(req.participant.id);
      if (current.has_spun) {
        const existing = db.prepare('SELECT full_name AS name FROM participants WHERE id = ?').get(current.recipient_id);
        db.exec('COMMIT');
        return { recipient: existing?.name ?? null, alreadySpun: true };
      }

      let setting = db.prepare('SELECT roster_locked FROM app_settings WHERE id = 1').get();
      if (!setting.roster_locked) {
        const participants = db.prepare('SELECT id FROM participants ORDER BY id').all();
        if (participants.length < 2) {
          const error = new Error('Invite at least one more person before starting the draw.');
          error.status = 400;
          throw error;
        }

        const recipients = randomDerangement(participants);
        for (let index = 0; index < participants.length; index += 1) {
          db.prepare('UPDATE participants SET recipient_id = ? WHERE id = ?')
            .run(recipients[index].id, participants[index].id);
        }
        db.prepare('UPDATE app_settings SET roster_locked = 1 WHERE id = 1').run();
        setting = { roster_locked: 1 };
      }

      db.prepare('UPDATE participants SET has_spun = 1, spun_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(current.id);
      const assigned = db.prepare('SELECT full_name AS name FROM participants WHERE id = ?')
        .get(db.prepare('SELECT recipient_id FROM participants WHERE id = ?').get(current.id).recipient_id);
      db.exec('COMMIT');
      return { recipient: assigned.name, alreadySpun: false };
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    };

    try {
      return res.json(spin());
    } catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      throw error;
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const supplied = typeof req.body?.password === 'string' ? req.body.password : '';
    const suppliedHash = Buffer.from(hash(supplied), 'hex');
    const expectedHash = Buffer.from(expectedAdminHash, 'hex');
    if (!crypto.timingSafeEqual(suppliedHash, expectedHash)) {
      return res.status(401).json({ error: 'That admin password is not correct.' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    adminSessions.set(token, Date.now() + 8 * 60 * 60 * 1000);
    const adminCookie = cookieOptions().replace('Max-Age=31536000', 'Max-Age=28800');
    res.setHeader('Set-Cookie', `santa_admin=${encodeURIComponent(token)}; ${adminCookie}`);
    return res.json({ ok: true });
  });

  app.get('/api/admin/participants', requireAdmin, (_req, res) => {
    const participants = db.prepare(`
      SELECT p.id, p.full_name AS name, p.address, p.has_spun AS hasSpun,
        p.created_at AS createdAt, p.spun_at AS spunAt, recipient.full_name AS recipient
      FROM participants p
      LEFT JOIN participants recipient ON recipient.id = p.recipient_id
      ORDER BY p.id
    `).all().map((participant) => ({ ...participant, hasSpun: Boolean(participant.hasSpun) }));
    res.json({
      participants,
      locked: Boolean(db.prepare('SELECT roster_locked FROM app_settings WHERE id = 1').get().roster_locked),
    });
  });

  app.delete('/api/admin/participants/:id', requireAdmin, (req, res) => {
    if (db.prepare('SELECT roster_locked FROM app_settings WHERE id = 1').get().roster_locked) {
      return res.status(423).json({ error: 'Participants cannot be removed after the draw has started.' });
    }
    const result = db.prepare('DELETE FROM participants WHERE id = ?').run(Number(req.params.id));
    if (!result.changes) return res.status(404).json({ error: 'Participant not found.' });
    return res.status(204).end();
  });

  app.post('/api/admin/logout', requireAdmin, (req, res) => {
    const token = cookieValue(req, 'santa_admin');
    adminSessions.delete(token);
    res.setHeader('Set-Cookie', 'santa_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return res.json({ ok: true });
  });

  app.post('/api/participant/logout', (_req, res) => {
    res.setHeader('Set-Cookie', 'santa_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return res.json({ ok: true });
  });

  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  app.use((error, _req, res, _next) => {
    console.error(error);
    if (!res.headersSent) res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(root, 'dist')));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(root, 'dist', 'index.html')));
  }

  return { app, db };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { app } = createApp();
  const port = Number(process.env.PORT ?? 3001);
  app.listen(port, () => console.log(`Secret Santa server listening at http://localhost:${port}`));
}
