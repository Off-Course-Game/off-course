import { test } from 'vitest';
import assert from 'node:assert/strict';
import { normalizeCredentials, validateAuth } from './authValidation.js';

const registration = {
  username: ' Pirate ', email: ' PLAYER@Example.com ',
  characterName: ' Captain ', password: ' password ',
  confirmPassword: ' password ', extra: 'not sent',
};

test('registration normalization sends only contract fields, preserving password', () => {
  assert.deepEqual(normalizeCredentials(registration, 'register'), {
    username: 'pirate', email: 'player@example.com',
    characterName: 'Captain', password: ' password ',
  });
});

test('login normalization accepts username or email and excludes extra fields', () => {
  for (const [identifier, expected] of [
    [' Pirate ', 'pirate'], [' PLAYER@Example.com ', 'player@example.com'],
  ]) {
    assert.deepEqual(normalizeCredentials({ ...registration, identifier }, 'login'), {
      identifier: expected, password: ' password ',
    });
  }
});

test('registration checks all required fields', () => {
  assert.deepEqual(validateAuth(registration, 'register'), {});
  assert.deepEqual(Object.keys(validateAuth({}, 'register')).sort(),
    ['username', 'email', 'characterName', 'password'].sort());
});

test('username rejects invalid types, characters and lengths', () => {
  for (const username of [123, null, '', 'ab', 'a'.repeat(31), 'a!b', '\u05d0\u05d1\u05d2', 'a b']) {
    assert.ok(validateAuth({ ...registration, username }, 'register').username);
  }
  for (const username of ['abc', 'a'.repeat(30), ' A_B-1 ']) {
    assert.equal(validateAuth({ ...registration, username }, 'register').username, undefined);
  }
});

test('email is required, valid, and limited to 254 characters', () => {
  for (const email of ['', null, 'bad', 'a@b', 'a b@example.com', `${'a'.repeat(250)}@x.io`]) {
    assert.ok(validateAuth({ ...registration, email }, 'register').email);
  }
  assert.equal(validateAuth({ ...registration, email: `${'a'.repeat(249)}@x.io` }, 'register').email, undefined);
});

test('character name uses trimmed Unicode character count', () => {
  for (const characterName of ['', '  ', 'a'.repeat(41), 3]) {
    assert.ok(validateAuth({ ...registration, characterName }, 'register').characterName);
  }
  assert.deepEqual(validateAuth({ ...registration, characterName: ' \u{1F680}'.trim().repeat(40) }, 'register'), {});
});

test('registration password uses Unicode count and 72-byte UTF-8 limit, with no trimming', () => {
  for (const password of ['1234567', '\u00e9'.repeat(37), '\u{1F680}'.repeat(19), 12345678]) {
    assert.ok(validateAuth({ ...registration, password }, 'register').password);
  }
  for (const password of ['12345678', '\u00e9'.repeat(36), '\u{1F680}'.repeat(8), '        ']) {
    assert.deepEqual(validateAuth({ ...registration, password }, 'register'), {});
  }
});

test('login accepts both identifier formats and requires only a nonempty password up to 72 bytes', () => {
  for (const identifier of [' Pirate ', ' PLAYER@example.com ']) {
    assert.deepEqual(validateAuth({ identifier, password: 'x' }, 'login'), {});
  }
  for (const identifier of [undefined, '', 123, 'a!', 'a@b']) {
    assert.ok(validateAuth({ identifier, password: 'x' }, 'login').identifier);
  }
  for (const password of ['', '\u00e9'.repeat(37), null]) {
    assert.ok(validateAuth({ identifier: 'pirate', password }, 'login').password);
  }
});
