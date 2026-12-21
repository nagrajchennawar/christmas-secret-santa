import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_PASSCODE_KEY, createAdminPasscode, readAdminPasscode, verifyAdminPasscode,
} from './adminPasscode.js';

function createMemoryStorage() {
  const entries = new Map();
  return {
    getItem(key) {
      return entries.get(key) ?? null;
    },
    setItem(key, value) {
      entries.set(key, value);
    },
  };
}

test('organiser passcode is stored as a salted hash and verifies without storing plaintext', async () => {
  const storage = createMemoryStorage();
  await createAdminPasscode('a-long-test-passcode', storage);

  const stored = storage.getItem(ADMIN_PASSCODE_KEY);
  assert.equal(stored.includes('a-long-test-passcode'), false);
  assert.equal(readAdminPasscode(storage).algorithm, 'PBKDF2-SHA-256');
  assert.equal(await verifyAdminPasscode('a-long-test-passcode', storage), true);
  assert.equal(await verifyAdminPasscode('the-wrong-passcode', storage), false);
});

test('organiser passcode requires at least eight characters', async () => {
  await assert.rejects(() => createAdminPasscode('short'), /between 8 and 128/);
});
