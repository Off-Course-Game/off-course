import { test } from 'vitest';
import assert from 'node:assert/strict';
import { ApiError, authErrorMessage, authFieldErrors } from './authErrors.js';

test('duplicate usernames and emails map to their own fields', () => {
  for (const code of ['USERNAME_TAKEN', 'DUPLICATE_USERNAME']) {
    assert.deepEqual(authFieldErrors(new ApiError(code, 409)), { username: 'This username is already taken.' });
  }
  assert.deepEqual(authFieldErrors(new ApiError('EMAIL_TAKEN', 409)), { email: 'This email is already registered.' });
});

test('validation details use safe local messages and ignore unknown fields', () => {
  const error = new ApiError('VALIDATION_ERROR', 400, [
    { field: 'email', message: 'private details' }, { field: 'identifier', message: 'private details' },
    { field: '__proto__', message: 'ignored' }, { field: 'unknown', message: 'ignored' },
  ]);
  assert.deepEqual(authFieldErrors(error), { email: 'Please check this value.', identifier: 'Please check this value.' });
});

test('unknown server error gets a safe fallback, not raw server message', () => {
  assert.equal(authErrorMessage(new ApiError('UNKNOWN_PRIVATE_CODE')), 'Something went wrong. Please try again.');
  assert.deepEqual(authFieldErrors(new ApiError('UNKNOWN_PRIVATE_CODE')), {});
});
