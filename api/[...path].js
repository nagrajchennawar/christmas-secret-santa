import crypto from 'node:crypto';
import pg from 'pg';
import { randomDerangement } from '../server/draw.js';

const { Pool } = pg;
const SESSION_COOKIE = 'santa_session';
const ADMIN_COOKIE = 'santa_admin';
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000;
const POOL_KEY = '__evergreenPostgresPool';
let schemaPromise;

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function getPool() {
  if (!process.env.DATABASE_URL) {
    const error = new Error('DATABASE_URL is not configured.');
    error.status = 503;
    throw error;
  }
  if (!globalThis[POOL_KEY]) {
    globalThis[POOL_KEY] = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 1,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }
  return globalThis[POOL_KEY];
}

async function initializeSchema(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      id SMALLINT PRIMARY KEY CHECK (id = 1),
      roster_locked BOOLEAN NOT NULL DEFAULT FALSE
    )
  `);
  await pool.query(`
    INSERT INTO app_settings (id, roster_locked) VALUES (1, FALSE)
    ON CONFLICT (id) DO NOTHING
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS participants (
      id BIGSERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      address TEXT NOT NULL,
      normalized_name TEXT NOT NULL,
      normalized_address TEXT NOT NULL,
      session_hash TEXT NOT NULL UNIQUE,
      recipient_id BIGINT UNIQUE REFERENCES participants(id) ON DELETE RESTRICT,
      has_spun BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      spun_at TIMESTAMPTZ,
      CHECK (recipient_id IS NULL OR recipient_id != id)
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS unique_registration
    ON participants (normalized_name, normalized_address)
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      expires_at TIMESTAMPTZ NOT NULL
    )
  `);
}

async function database() {
  const pool = getPool();
  if (!schemaPromise) schemaPromise = initializeSchema(pool);
  try {
    await schemaPromise;
  } catch (error) {
    schemaPromise = undefined;
    throw error;
  }
  return pool;
}

function parseCookies(req) {
  const result = {};
  for (const item of (req.headers.cookie ?? '').split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    const key = item.slice(0, separator).trim();
    try {
      result[key] = decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      result[key] = '';
    }
  }
  return result;
}

function setCookie(res, name, value, maxAge) {
  res.setHeader(
    'Set-Cookie',
    `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAge}`,
  );
}

function clearCookie(res, name) {
  res.setHeader('Set-Cookie', `${name}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`);
}

function json(res, status, value) {
  return res.status(status).json(value);
}

function requestBody(req) {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      const error = new Error('Request body must be valid JSON.');
      error.status = 400;
      throw error;
    }
  }
  return req.body && typeof req.body === 'object' ? req.body : {};
}

async function participantFromRequest(req, pool) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const result = await pool.query(
    'SELECT * FROM participants WHERE session_hash = $1',
    [hash(token)],
  );
  return result.rows[0] ?? null;
}

async function requireAdmin(req, pool) {
  const token = parseCookies(req)[ADMIN_COOKIE];
  if (!token) return false;
  const result = await pool.query(
    'SELECT 1 FROM admin_sessions WHERE token_hash = $1 AND expires_at > NOW()',
    [hash(token)],
  );
  return result.rowCount > 0;
}

async function handle(req, res, pool, pathname) {
  if (req.method === 'GET' && pathname === '/api/health') {
    await pool.query('SELECT 1');
    return json(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/me') {
    const participant = await participantFromRequest(req, pool);
    const setting = await pool.query('SELECT roster_locked FROM app_settings WHERE id = 1');
    const roster = participant
      ? (await pool.query('SELECT id, full_name AS name FROM participants ORDER BY id')).rows
      : [];
    let recipient = null;
    if (participant?.recipient_id) {
      const result = await pool.query(
        'SELECT full_name AS name FROM participants WHERE id = $1',
        [participant.recipient_id],
      );
      recipient = result.rows[0]?.name ?? null;
    }
    return json(res, 200, {
      participant: participant
        ? { id: participant.id, name: participant.full_name, hasSpun: participant.has_spun }
        : null,
      roster,
      recipient,
      locked: Boolean(setting.rows[0]?.roster_locked),
    });
  }

  if (req.method === 'POST' && pathname === '/api/register') {
    const body = requestBody(req);
    const name = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : '';
    const address = typeof body.address === 'string' ? body.address.trim().replace(/\s+/g, ' ') : '';
    if (name.length < 2 || name.length > 100 || address.length < 8 || address.length > 300) {
      return json(res, 400, { error: 'Enter your full name and a complete address.' });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const setting = await client.query(
        'SELECT roster_locked FROM app_settings WHERE id = 1 FOR UPDATE',
      );
      if (setting.rows[0].roster_locked) {
        await client.query('ROLLBACK');
        return json(res, 423, { error: 'The draw has started, so registrations are closed.' });
      }
      const token = crypto.randomBytes(32).toString('base64url');
      const created = await client.query(`
        INSERT INTO participants (full_name, address, normalized_name, normalized_address, session_hash)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (normalized_name, normalized_address) DO NOTHING
        RETURNING id
      `, [name, address, name.toLocaleLowerCase(), address.toLocaleLowerCase(), hash(token)]);
      if (!created.rowCount) {
        await client.query('ROLLBACK');
        return json(res, 409, { error: 'This name and address are already registered.' });
      }
      await client.query('COMMIT');
      setCookie(res, SESSION_COOKIE, token, 31536000);
      return json(res, 201, { id: created.rows[0].id, name });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  if (req.method === 'POST' && pathname === '/api/spin') {
    const participant = await participantFromRequest(req, pool);
    if (!participant) return json(res, 401, { error: 'Please register to continue.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const setting = await client.query(
        'SELECT roster_locked FROM app_settings WHERE id = 1 FOR UPDATE',
      );
      const currentResult = await client.query(
        'SELECT * FROM participants WHERE id = $1 FOR UPDATE',
        [participant.id],
      );
      const current = currentResult.rows[0];
      if (!current) {
        await client.query('ROLLBACK');
        return json(res, 401, { error: 'Please register to continue.' });
      }
      if (current.has_spun) {
        const existing = current.recipient_id
          ? await client.query('SELECT full_name AS name FROM participants WHERE id = $1', [current.recipient_id])
          : null;
        await client.query('COMMIT');
        return json(res, 200, { recipient: existing?.rows[0]?.name ?? null, alreadySpun: true });
      }

      if (!setting.rows[0].roster_locked) {
        const people = await client.query('SELECT id FROM participants ORDER BY id FOR UPDATE');
        if (people.rowCount < 2) {
          await client.query('ROLLBACK');
          return json(res, 400, { error: 'Invite at least one more person before starting the draw.' });
        }
        const recipients = randomDerangement(people.rows);
        for (let index = 0; index < people.rows.length; index += 1) {
          await client.query('UPDATE participants SET recipient_id = $1 WHERE id = $2', [
            recipients[index].id,
            people.rows[index].id,
          ]);
        }
        await client.query('UPDATE app_settings SET roster_locked = TRUE WHERE id = 1');
      }

      await client.query(
        'UPDATE participants SET has_spun = TRUE, spun_at = NOW() WHERE id = $1',
        [current.id],
      );
      const assignment = await client.query(
        'SELECT recipient.full_name AS name FROM participants participant JOIN participants recipient ON recipient.id = participant.recipient_id WHERE participant.id = $1',
        [current.id],
      );
      await client.query('COMMIT');
      return json(res, 200, { recipient: assignment.rows[0].name, alreadySpun: false });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  if (req.method === 'POST' && pathname === '/api/admin/login') {
    const password = process.env.SANTA_ADMIN_PASSWORD;
    if (!password || password.length < 12) {
      return json(res, 503, { error: 'Admin sign-in is not configured. Set SANTA_ADMIN_PASSWORD in Vercel.' });
    }
    const supplied = requestBody(req).password;
    const suppliedHash = Buffer.from(hash(typeof supplied === 'string' ? supplied : ''), 'hex');
    const expectedHash = Buffer.from(hash(password), 'hex');
    if (!crypto.timingSafeEqual(suppliedHash, expectedHash)) {
      return json(res, 401, { error: 'That admin password is not correct.' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_MS);
    await pool.query('DELETE FROM admin_sessions WHERE expires_at <= NOW()');
    await pool.query(
      'INSERT INTO admin_sessions (token_hash, expires_at) VALUES ($1, $2)',
      [hash(token), expiresAt],
    );
    setCookie(res, ADMIN_COOKIE, token, ADMIN_SESSION_MS / 1000);
    return json(res, 200, { ok: true });
  }

  if (pathname === '/api/admin/participants' && req.method === 'GET') {
    if (!await requireAdmin(req, pool)) return json(res, 401, { error: 'Admin sign-in required.' });
    const participants = await pool.query(`
      SELECT p.id, p.full_name AS name, p.address, p.has_spun AS "hasSpun",
        p.created_at AS "createdAt", p.spun_at AS "spunAt", recipient.full_name AS recipient
      FROM participants p
      LEFT JOIN participants recipient ON recipient.id = p.recipient_id
      ORDER BY p.id
    `);
    const setting = await pool.query('SELECT roster_locked FROM app_settings WHERE id = 1');
    return json(res, 200, {
      participants: participants.rows,
      locked: Boolean(setting.rows[0]?.roster_locked),
    });
  }

  const deleteParticipant = pathname.match(/^\/api\/admin\/participants\/(\d+)$/);
  if (req.method === 'DELETE' && deleteParticipant) {
    if (!await requireAdmin(req, pool)) return json(res, 401, { error: 'Admin sign-in required.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const setting = await client.query(
        'SELECT roster_locked FROM app_settings WHERE id = 1 FOR UPDATE',
      );
      if (setting.rows[0].roster_locked) {
        await client.query('ROLLBACK');
        return json(res, 423, { error: 'Participants cannot be removed after the draw has started.' });
      }
      const removed = await client.query(
        'DELETE FROM participants WHERE id = $1 RETURNING id',
        [deleteParticipant[1]],
      );
      await client.query('COMMIT');
      if (!removed.rowCount) return json(res, 404, { error: 'Participant not found.' });
      return res.status(204).end();
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const token = parseCookies(req)[ADMIN_COOKIE];
    if (token) await pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [hash(token)]);
    clearCookie(res, ADMIN_COOKIE);
    return json(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/participant/logout') {
    clearCookie(res, SESSION_COOKIE);
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'API route not found.' });
}

export default async function handler(req, res) {
  try {
    const pool = await database();
    const pathname = new URL(req.url, 'https://vercel.local').pathname.replace(/\/+$/, '') || '/';
    return await handle(req, res, pool, pathname);
  } catch (error) {
    if (error.status) return json(res, error.status, { error: error.message });
    console.error(error);
    return json(res, 500, { error: 'Something went wrong. Please try again.' });
  }
}
