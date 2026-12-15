import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createApiClient } from './apiClient.js';
import { authErrorMessage } from '../utils/authErrors.js';

const ok = data => new Response(JSON.stringify({ success: true, data }), { status: 200 });

test('default CSRF header is sent on mutations, not safe methods', async () => {
  const calls = [];
  const api = createApiClient({ fetchImpl: async (url, opts) => { calls.push({ url, opts }); return ok({}); } });
  for (const method of ['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE']) {
    await api.request('/auth/me', { method });
  }
  for (const { opts } of calls) {
    assert.equal(opts.credentials, 'same-origin');
    assert.equal(opts.cache, 'no-store');
    assert.equal(opts.headers['X-CSRF-Protection'], ['GET', 'HEAD', 'OPTIONS'].includes(opts.method) ? undefined : '1');
  }
});

test('explicitly disabled CSRF strategy fails closed before fetch', async () => {
  let calls = 0;
  const api = createApiClient({ csrfHeaders: null, fetchImpl: async () => { calls++; return ok({}); } });
  await assert.rejects(api.request('/auth/login', { method: 'POST', body: {} }), { code: 'CSRF_NOT_CONFIGURED' });
  assert.equal(calls, 0);
});

test('API preserves error codes and status but never displays raw server messages', async () => {
  const api = createApiClient({ fetchImpl: async () => new Response(JSON.stringify({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'private server detail' } }), { status: 401 }) });
  await assert.rejects(api.request('/auth/me'), err => {
    assert.equal(err.status, 401);
    assert.equal(err.code, 'INVALID_CREDENTIALS');
    assert.equal(authErrorMessage(err), 'Incorrect username/email or password.');
    assert.ok(!err.message.includes('private server detail'));
    return true;
  });
});

test('network timeout is finite and aborts the request', async () => {
  let signal;
  const api = createApiClient({ timeoutMs: 10, fetchImpl: (_url, opts) => { signal = opts.signal; return new Promise(() => {}); } });
  await assert.rejects(api.request('/auth/me'), { code: 'REQUEST_TIMEOUT' });
  assert.equal(signal.aborted, true);
});

test('malformed success envelope is rejected', async () => {
  for (const payload of [{ success: true, data: [] }, { success: true }, { success: false, data: {} }]) {
    const api = createApiClient({ fetchImpl: async () => new Response(JSON.stringify(payload), { status: 200 }) });
    await assert.rejects(api.request('/auth/me'), { code: 'INVALID_RESPONSE' });
  }
});

test('network failure is normalized', async () => {
  const api = createApiClient({ fetchImpl: async () => { throw new Error('offline'); } });
  await assert.rejects(api.request('/auth/me'), { code: 'NETWORK_ERROR' });
});
