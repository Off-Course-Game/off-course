import { test } from 'vitest';
import assert from 'node:assert/strict';
import { createAuthStore } from './authStore.js';
import { ApiError } from '../utils/authErrors.js';

const user = { id: 'u1', username: 'pirate', email: 'player@example.com', characterName: 'Captain', tutorialCompleted: false };
const registration = { username: ' Pirate ', email: ' PLAYER@example.com ', characterName: ' Captain ', password: ' password ' };
const login = { identifier: ' Pirate ', password: ' password ' };
const emailLogin = { identifier: ' PLAYER@example.com ', password: ' password ' };
function deferred() { let resolve, reject; const promise = new Promise((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; }
function service(overrides = {}) {
  return { me: async () => { throw new ApiError('UNAUTHORIZED', 401); }, login: async () => user, register: async () => user, logout: async () => {}, request: async () => ({}), ...overrides };
}


test('session starts blocked, me restores a user or returns anonymous', async () => {
  const store = createAuthStore(service({ me: async () => user }));
  assert.equal(store.getSnapshot().status, 'checking');
  await assert.rejects(store.requestProtected('/game/progress'), { code: 'STALE_SESSION' });
  await store.refreshSession(); assert.equal(store.getSnapshot().user, user);
  const guest = createAuthStore(service()); await guest.refreshSession(); assert.equal(guest.getSnapshot().status, 'anonymous');
});
test('duplicate login is rejected, invalid credentials do not authenticate', async () => {
  const wait = deferred(); let calls = 0;
  const store = createAuthStore(service({ login: () => { calls++; return wait.promise; } }));
  await store.refreshSession(); const first = assert.rejects(store.login(login), { code: 'INVALID_CREDENTIALS' });
  await assert.rejects(store.login(login), { code: 'AUTH_BUSY' });
  wait.reject(new ApiError('INVALID_CREDENTIALS', 401));
  await first;
  assert.equal(calls, 1); assert.equal(store.getSnapshot().status, 'anonymous');
});
test('registration authenticates; protected 401 clears session', async () => {
  const store = createAuthStore(service({ request: async () => { throw new ApiError('UNAUTHORIZED', 401); } }));
  await store.refreshSession(); await store.register(registration);
  assert.equal(store.getSnapshot().status, 'authenticated');
  await assert.rejects(store.requestProtected('/game/progress'), { code: 'UNAUTHORIZED' });
  assert.equal(store.getSnapshot().user, null);
});
test('logout invalidates old protected responses and failed logout remains blocked', async () => {
  const wait = deferred(); let attempts = 0;
  const store = createAuthStore(service({ request: () => wait.promise, logout: async () => { if (++attempts === 1) throw new ApiError('NETWORK_ERROR'); } }));
  await store.refreshSession(); await store.login(login);
  const request = store.requestProtected('/game/progress');
  await assert.rejects(store.logout(), { code: 'NETWORK_ERROR' });
  assert.equal(store.getSnapshot().status, 'logoutFailed');
  await store.refreshSession(); assert.equal(store.getSnapshot().status, 'logoutFailed');
  wait.resolve({ progress: {} }); await assert.rejects(request, { code: 'STALE_SESSION' });
  await store.logout(); assert.equal(store.getSnapshot().status, 'anonymous');
});
test('late /me cannot reauthenticate after logout', async () => {
  const wait = deferred(); let count = 0;
  const store = createAuthStore(service({ me: () => ++count === 1 ? Promise.resolve(user) : wait.promise }));
  await store.refreshSession(); const check = store.refreshSession();
  await store.logout(); wait.resolve(user); await check;
  assert.equal(store.getSnapshot().status, 'anonymous');
});
test('lost login response requires verification instead of blind retry', async () => {
  let loginCalls = 0;
  let meCalls = 0;
  const store = createAuthStore(service({
    me: async () => {
      meCalls++;
      throw new ApiError('UNAUTHORIZED', 401);
    },
    login: async () => {
      loginCalls++;
      throw new ApiError('REQUEST_TIMEOUT');
    },
  }));

  await store.refreshSession();
  await assert.rejects(store.login(login), { code: 'AUTH_OUTCOME_UNCERTAIN' });
  assert.equal(store.getSnapshot().status, 'anonymous');
  assert.equal(store.getSnapshot().error.code, 'AUTH_OUTCOME_UNCERTAIN');
  assert.equal(loginCalls, 1);
  assert.equal(meCalls, 2);
});


test('direct login rejects missing identifier without calling the service', async () => {
  let calls = 0;
  const store = createAuthStore(service({ login: async () => { calls++; return user; } }));
  await store.refreshSession();
  await assert.rejects(store.login({ username: 'pirate', password: 'x' }), { code: 'VALIDATION_ERROR', status: 400 });
  assert.equal(calls, 0);
  assert.equal(store.getSnapshot().status, 'anonymous');
});

test('successful login supports username and email', async () => {
  for (const values of [login, emailLogin]) {
    const store = createAuthStore(service());
    await store.refreshSession();
    assert.deepEqual(await store.login(values), user);
    assert.equal(store.getSnapshot().status, 'authenticated');
  }
});

test('lost login response is recovered only with matching username or email', async () => {
  for (const values of [login, emailLogin]) {
    let meCalls = 0;
    let loginCalls = 0;
    const store = createAuthStore(service({
      me: async () => { if (++meCalls === 1) throw new ApiError('UNAUTHORIZED', 401); return user; },
      login: async () => { loginCalls++; throw new ApiError('REQUEST_TIMEOUT'); },
    }));
    await store.refreshSession();
    assert.deepEqual(await store.login(values), user);
    assert.equal(store.getSnapshot().status, 'authenticated');
    assert.equal(loginCalls, 1);
    assert.equal(meCalls, 2);
  }
});

test('lost login response with another email blocks access', async () => {
  let count = 0;
  const store = createAuthStore(service({
    me: async () => { if (++count === 1) throw new ApiError('UNAUTHORIZED', 401); return { ...user, email: 'other@example.com' }; },
    login: async () => { throw new ApiError('REQUEST_TIMEOUT'); },
  }));
  await store.refreshSession();
  await assert.rejects(store.login(emailLogin), { code: 'SESSION_USER_MISMATCH' });
  assert.equal(store.getSnapshot().status, 'sessionError');
  assert.equal(store.getSnapshot().user, null);
  await assert.rejects(store.requestProtected('/game/progress'), { code: 'STALE_SESSION' });
});

test('session refresh network failure blocks access and successful retry restores it', async () => {
  let fail = false;
  const store = createAuthStore(service({ me: async () => { if (fail) throw new ApiError('NETWORK_ERROR'); return user; } }));
  await store.refreshSession();
  fail = true;
  await store.refreshSession();
  assert.equal(store.getSnapshot().status, 'sessionError');
  assert.equal(store.getSnapshot().user, null);
  await assert.rejects(store.requestProtected('/game/progress'), { code: 'STALE_SESSION' });
  fail = false;
  await store.refreshSession();
  assert.equal(store.getSnapshot().status, 'authenticated');
});

test('logout from sessionError is allowed and clears the session', async () => {
  const store = createAuthStore(service({ me: async () => { throw new ApiError('NETWORK_ERROR'); } }));
  await store.refreshSession();
  assert.equal(store.getSnapshot().status, 'sessionError');
  await store.logout();
  assert.equal(store.getSnapshot().status, 'anonymous');
});

test('external login and logout refresh the receiving store without broadcasting again', async () => {
  let sharedUser = null;
  let notifications = 0;
  const a = createAuthStore(service({
    login: async () => { sharedUser = user; return user; },
    logout: async () => { sharedUser = null; },
  }));
  const b = createAuthStore(service({ me: async () => {
    if (!sharedUser) throw new ApiError('UNAUTHORIZED', 401);
    return sharedUser;
  } }));
  let sync;
  const unsubscribe = a.subscribeSessionChanges(() => { sync = b.syncExternalSession(); });
  b.subscribeSessionChanges(() => { notifications++; });
  await a.refreshSession(); await b.refreshSession();
  await a.login(login); await sync;
  assert.equal(b.getSnapshot().status, 'authenticated');
  await a.logout(); await sync;
  assert.equal(b.getSnapshot().status, 'anonymous');
  assert.equal(notifications, 0);
  unsubscribe();
});

test('external account change invalidates outstanding protected responses', async () => {
  let current = user;
  const wait = deferred();
  const store = createAuthStore(service({ me: async () => current, request: () => wait.promise }));
  await store.refreshSession();
  const oldRevision = store.getSnapshot().revision;
  const request = assert.rejects(store.requestProtected('/game/progress'), { code: 'STALE_SESSION' });
  current = { ...user, id: 'u2', username: 'other', email: 'other@example.com' };
  await store.syncExternalSession();
  assert.equal(store.getSnapshot().user.id, 'u2');
  assert.ok(store.getSnapshot().revision > oldRevision);
  wait.resolve({ progress: {} }); await request;
});

test('external event during login invalidates the stale result and rechecks session', async () => {
  let current = null;
  const wait = deferred();
  const store = createAuthStore(service({
    login: () => wait.promise,
    me: async () => { if (!current) throw new ApiError('UNAUTHORIZED', 401); return current; },
  }));
  await store.refreshSession();
  const attempt = assert.rejects(store.login(login), { code: 'STALE_SESSION' });
  await store.syncExternalSession();
  current = { ...user, id: 'u2', username: 'other', email: 'other@example.com' };
  wait.resolve(user);
  await attempt;
  assert.equal(store.getSnapshot().user.id, 'u2');
});

test('external sync supersedes an old pending me response', async () => {
  const wait = deferred(); let count = 0;
  const store = createAuthStore(service({ me: () => {
    if (++count === 1) return Promise.resolve(user);
    if (count === 2) return wait.promise;
    return Promise.reject(new ApiError('UNAUTHORIZED', 401));
  } }));
  await store.refreshSession();
  const old = store.refreshSession();
  await store.syncExternalSession();
  wait.resolve(user); await old;
  assert.equal(store.getSnapshot().status, 'anonymous');
});
