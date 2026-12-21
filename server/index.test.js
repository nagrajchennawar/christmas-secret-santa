import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from './index.js';

test('registrations are unique and the draw creates a private, one-to-one derangement', async (t) => {
  const db = new DatabaseSync(':memory:');
  const { app } = createApp({ db, adminPassword: 'a-test-only-admin-password' });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const guests = [];

  t.after(() => {
    server.close();
    db.close();
  });

  async function request(url, options = {}) {
    const response = await fetch(`${base}${url}`, options);
    const body = response.status === 204 ? null : await response.json();
    return { response, body, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  const health = await request('/api/health');
  assert.equal(health.response.status, 200);
  assert.equal(health.body.ok, true);

  for (const [fullName, address] of [
    ['Alex North', '12 Pine Road, Northville, CA 90001'],
    ['Blair Green', '5 Maple Avenue, Southtown, CA 90002'],
    ['Casey Snow', '98 Cedar Street, Eastvale, CA 90003'],
  ]) {
    const result = await request('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, address }),
    });
    assert.equal(result.response.status, 201);
    guests.push({ name: fullName, cookie: result.cookie });
  }

  const duplicate = await request('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: '  ALEX  NORTH ', address: '12 PINE ROAD, NORTHVILLE, CA 90001' }),
  });
  assert.equal(duplicate.response.status, 409);

  const anonymous = await request('/api/admin/participants');
  assert.equal(anonymous.response.status, 401);

  for (const guest of guests) {
    const result = await request('/api/spin', { method: 'POST', headers: { Cookie: guest.cookie } });
    assert.equal(result.response.status, 200);
    guest.recipient = result.body.recipient;
    assert.notEqual(guest.recipient, guest.name);

    const ownSession = await request('/api/me', { headers: { Cookie: guest.cookie } });
    assert.equal(ownSession.body.recipient, guest.recipient);
    assert.equal('address' in ownSession.body.participant, false);

    const repeated = await request('/api/spin', { method: 'POST', headers: { Cookie: guest.cookie } });
    assert.equal(repeated.body.recipient, guest.recipient);
    assert.equal(repeated.body.alreadySpun, true);
  }
  assert.equal(new Set(guests.map((guest) => guest.recipient)).size, guests.length);

  const login = await request('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'a-test-only-admin-password' }),
  });
  assert.equal(login.response.status, 200);

  const adminView = await request('/api/admin/participants', { headers: { Cookie: login.cookie } });
  assert.equal(adminView.response.status, 200);
  assert.equal(adminView.body.locked, true);
  assert.equal(adminView.body.participants.length, 3);
  assert.equal(adminView.body.participants.every((person) => person.hasSpun && person.recipient), true);

  const lateRegistration = await request('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'New Friend', address: '8 Birch Lane, Westfield, CA 90004' }),
  });
  assert.equal(lateRegistration.response.status, 423);
});
