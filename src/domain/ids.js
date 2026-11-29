import { randomInt, randomUUID } from 'node:crypto';

// No 0, O, 1, I or L, so a reference is safe to read aloud.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newId() {
  return randomUUID();
}

export function newReference(length = 8) {
  let ref = '';
  for (let i = 0; i < length; i++) {
    ref += ALPHABET[randomInt(ALPHABET.length)];
  }
  return ref;
}
