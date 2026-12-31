import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createApiClient } from './apiClient.js';
import { createAuthService, toUserProfile } from './authService.js';

const user = { id: 'u1', username: 'pirate', email: 'player@example.com', characterName: 'Captain', tutorialCompleted: false };
const registration = { username: ' Pirate ', email: ' PLAYER@example.com ', characterName: ' Captain ', password: ' password ', confirmPassword: ' password ', extra: true };
const ok = data => new Response(JSON.stringify({ success: true, data }), { status: 200 });

test('auth API uses exact contract payloads, methods, cookie credentials and CSRF', async () => {
  const calls = [];
  const api = createApiClient({ fetchImpl: async (url, opts) => {
    calls.push({ url, opts });
    return ok(url.endsWith('/logout') ? {} : { user: { ...user, passwordHash: 'must-not-expose' } });
  } });
  const auth = createAuthService(api);
  assert.deepEqual(await auth.register(registration), user);
  assert.deepEqual(await auth.login({ identifier: ' Pirate ', password: ' password ' }), user);
  assert.deepEqual(await auth.login({ identifier: ' PLAYER@example.com ', password: ' password ' }), user);
  assert.deepEqual(await auth.me(), user);
  await auth.logout();
  assert.deepEqual(calls.map(c => c.url), ['/api/auth/register', '/api/auth/login', '/api/auth/login', '/api/auth/me', '/api/auth/logout']);
  assert.deepEqual(calls.map(c => c.opts.method), ['POST', 'POST', 'POST', 'GET', 'POST']);
  assert.deepEqual(JSON.parse(calls[0].opts.body), { username: 'pirate', email: 'player@example.com', characterName: 'Captain', password: ' password ' });
  assert.deepEqual(JSON.parse(calls[1].opts.body), { identifier: 'pirate', password: ' password ' });
  assert.deepEqual(JSON.parse(calls[2].opts.body), { identifier: 'player@example.com', password: ' password ' });
  for (const { opts } of calls) {
    assert.equal(opts.credentials, 'same-origin');
    assert.equal(opts.headers['X-CSRF-Protection'], opts.method === 'GET' ? undefined : '1');
  }
  assert.equal('body' in calls[3].opts, false);
  assert.equal('body' in calls[4].opts, false);
});

test('public user profile strips private and unexpected fields', () => {
  assert.deepEqual(toUserProfile({ ...user, passwordHash: 'secret', token: 'secret', extra: 123 }), user);
});

test('public user profile rejects missing or invalid contract fields', () => {
  for (const key of Object.keys(user)) {
    assert.throws(() => toUserProfile({ ...user, [key]: undefined }), { code: 'INVALID_RESPONSE' });
  }
  assert.throws(() => toUserProfile({ ...user, email: '' }), { code: 'INVALID_RESPONSE' });
  assert.throws(() => toUserProfile(null), { code: 'INVALID_RESPONSE' });
});
