export const STORAGE_KEY = 'evergreen-secret-santa-v1';

export function createEmptyStore() {
  return {
    version: 1,
    participants: [],
    activeParticipantId: null,
    locked: false,
  };
}

export function loadStore(storage = globalThis.localStorage) {
  const saved = storage.getItem(STORAGE_KEY);
  if (!saved) return createEmptyStore();

  let state;
  try {
    state = JSON.parse(saved);
  } catch {
    throw new Error('Saved browser data could not be read. Do not register until it is restored or cleared.');
  }
  if (
    state?.version !== 1
    || !Array.isArray(state.participants)
    || typeof state.locked !== 'boolean'
  ) {
    throw new Error('Saved browser data has an unsupported format. Do not register until it is restored or cleared.');
  }
  return state;
}

export function saveStore(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalize(value) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function registerParticipant(state, { fullName, address }) {
  const name = fullName.trim().replace(/\s+/g, ' ');
  const postalAddress = address.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 100 || postalAddress.length < 8 || postalAddress.length > 300) {
    throw new Error('Enter your full name and a complete address.');
  }
  if (state.locked) throw new Error('The draw has started, so registrations are closed.');
  if (state.participants.some((person) => (
    person.normalizedName === normalize(name)
    && person.normalizedAddress === normalize(postalAddress)
  ))) {
    throw new Error('This name and address are already registered. Use “Already registered?” to sign in.');
  }

  const id = globalThis.crypto.randomUUID();
  const participant = {
    id,
    name,
    address: postalAddress,
    normalizedName: normalize(name),
    normalizedAddress: normalize(postalAddress),
    recipientId: null,
    hasSpun: false,
  };
  return {
    ...state,
    participants: [...state.participants, participant],
    activeParticipantId: id,
  };
}

export function signInParticipant(state, { fullName, address }) {
  const name = normalize(fullName);
  const postalAddress = normalize(address);
  const participant = state.participants.find((person) => (
    person.normalizedName === name && person.normalizedAddress === postalAddress
  ));
  if (!participant) throw new Error('We could not find a matching registration on this browser.');
  return { ...state, activeParticipantId: participant.id };
}

export function signOutParticipant(state) {
  return { ...state, activeParticipantId: null };
}

export function removeParticipant(state, id) {
  if (state.locked) throw new Error('Participants cannot be removed after the draw has started.');
  return {
    ...state,
    participants: state.participants.filter((person) => person.id !== id),
  };
}

function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const value = new Uint32Array(1);
  do {
    globalThis.crypto.getRandomValues(value);
  } while (value[0] >= limit);
  return value[0] % max;
}

function randomDerangement(participants) {
  const shuffled = [...participants];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function spinParticipant(state, id) {
  const current = state.participants.find((person) => person.id === id);
  if (!current) throw new Error('Sign in to a registered participant before spinning.');
  if (current.hasSpun) {
    const existing = state.participants.find((person) => person.id === current.recipientId);
    return { state, recipient: existing?.name ?? null, alreadySpun: true };
  }

  let participants = state.participants;
  let locked = state.locked;
  let recipientId = current.recipientId;
  if (!locked) {
    if (participants.length < 2) throw new Error('Invite at least one more person before starting the draw.');
    const recipients = randomDerangement(participants);
    recipientId = recipients[participants.findIndex((person) => person.id === id)].id;
    participants = participants.map((person, index) => ({
      ...person,
      recipientId: recipients[index].id,
    }));
    locked = true;
  }

  participants = participants.map((person) => (
    person.id === id ? { ...person, hasSpun: true } : person
  ));
  const recipient = participants.find((person) => person.id === recipientId)?.name;
  if (!recipient) throw new Error('The draw could not find your match. Please contact the organiser.');

  return {
    state: { ...state, participants, locked },
    recipient,
    alreadySpun: false,
  };
}
