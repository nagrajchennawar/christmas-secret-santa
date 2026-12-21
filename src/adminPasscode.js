export const ADMIN_PASSCODE_KEY = 'evergreen-secret-santa-admin-passcode-v1';

const ITERATIONS = 180000;
const ALGORITHM = 'PBKDF2-SHA-256';

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) {
    throw new Error('The saved organiser passcode could not be read. Clear this browser’s organiser passcode to set a new one.');
  }
  return Uint8Array.from(value.match(/.{2}/g), (byte) => Number.parseInt(byte, 16));
}

async function deriveHash(passcode, salt, iterations) {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export function readAdminPasscode(storage = globalThis.localStorage) {
  const saved = storage.getItem(ADMIN_PASSCODE_KEY);
  if (!saved) return null;

  try {
    const record = JSON.parse(saved);
    if (
      record?.algorithm !== ALGORITHM
      || typeof record.salt !== 'string'
      || typeof record.hash !== 'string'
      || record.iterations !== ITERATIONS
    ) {
      throw new Error('Invalid passcode record.');
    }
    fromHex(record.salt);
    fromHex(record.hash);
    return record;
  } catch {
    throw new Error('The saved organiser passcode could not be read. Clear this browser’s organiser passcode to set a new one.');
  }
}

export async function createAdminPasscode(passcode, storage = globalThis.localStorage) {
  if (typeof passcode !== 'string' || passcode.length < 8 || passcode.length > 128) {
    throw new Error('Choose a passcode between 8 and 128 characters.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const digest = await deriveHash(passcode, salt, ITERATIONS);
  const record = {
    algorithm: ALGORITHM,
    iterations: ITERATIONS,
    salt: toHex(salt),
    hash: toHex(digest),
  };
  storage.setItem(ADMIN_PASSCODE_KEY, JSON.stringify(record));
  return record;
}

export async function verifyAdminPasscode(passcode, storage = globalThis.localStorage) {
  const record = readAdminPasscode(storage);
  if (!record || typeof passcode !== 'string') return false;
  const actual = await deriveHash(passcode, fromHex(record.salt), record.iterations);
  const expected = fromHex(record.hash);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual[index] ^ expected[index];
  }
  return difference === 0;
}
