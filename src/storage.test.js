import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptyStore, loadStore, registerParticipant, removeParticipant, saveStore,
  signInParticipant, spinParticipant,
} from './storage.js';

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

test('browser store persists registrations and rejects normalized duplicates', () => {
  const storage = createMemoryStorage();
  const initial = createEmptyStore();
  const registered = registerParticipant(initial, {
    fullName: 'Alex North',
    address: '12 Pine Road, Northville, CA 90001',
  });
  saveStore(registered, storage);

  assert.equal(loadStore(storage).participants.length, 1);
  assert.throws(() => registerParticipant(registered, {
    fullName: '  ALEX  NORTH ',
    address: '12 PINE ROAD, NORTHVILLE, CA 90001',
  }), /already registered/);
});

test('each guest receives a different recipient and can spin only once', () => {
  let state = createEmptyStore();
  for (const [fullName, address] of [
    ['Alex North', '12 Pine Road, Northville, CA 90001'],
    ['Blair Green', '5 Maple Avenue, Southtown, CA 90002'],
    ['Casey Snow', '98 Cedar Street, Eastvale, CA 90003'],
  ]) {
    state = registerParticipant(state, { fullName, address });
  }

  const guests = [...state.participants];
  const matches = [];
  for (const guest of guests) {
    const result = spinParticipant(state, guest.id);
    state = result.state;
    matches.push(result.recipient);
    assert.notEqual(result.recipient, guest.name);
    assert.equal(spinParticipant(state, guest.id).recipient, result.recipient);
  }

  assert.equal(new Set(matches).size, guests.length);
  assert.equal(state.locked, true);
  assert.throws(() => registerParticipant(state, {
    fullName: 'New Friend',
    address: '8 Birch Lane, Westfield, CA 90004',
  }), /registrations are closed/);
  assert.throws(() => removeParticipant(state, guests[0].id), /draw has started/);
});

test('participants can sign back in using the registered name and address', () => {
  const state = registerParticipant(createEmptyStore(), {
    fullName: 'Alex North',
    address: '12 Pine Road, Northville, CA 90001',
  });
  const signedIn = signInParticipant({ ...state, activeParticipantId: null }, {
    fullName: ' alex north ',
    address: ' 12 pine road, northville, ca 90001 ',
  });
  assert.equal(signedIn.activeParticipantId, state.activeParticipantId);
  assert.throws(() => signInParticipant(state, {
    fullName: 'Alex North',
    address: 'wrong address',
  }), /could not find/);
});

test('corrupt local data is reported rather than silently overwritten', () => {
  const storage = createMemoryStorage();
  storage.setItem('evergreen-secret-santa-v1', '{');
  assert.throws(() => loadStore(storage), /could not be read/);
});
