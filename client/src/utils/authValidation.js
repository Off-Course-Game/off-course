import { AUTH_RULES, AUTH_REQUEST_FIELDS } from '../config/authConfig.js';

export function normalizeCredentials(values, mode) {
  return Object.fromEntries(
    AUTH_REQUEST_FIELDS[mode].map(name => {
      const value = values[name];

      if (typeof value !== 'string') {
        return [name, value];
      }

      if (['username', 'email', 'identifier'].includes(name)) {
        return [name, value.trim().toLowerCase()];
      }

      if (name === 'characterName') {
        return [name, value.trim()];
      }

      return [name, value];
    })
  );
}

export function validateAuth(values, mode) {
  const data = normalizeCredentials(values, mode);
  const errors = {};

  const validEmail = value =>
    typeof value === 'string' &&
    value.length <= AUTH_RULES.emailMax &&
    AUTH_RULES.email.test(value);

  if (mode === 'register') {
    const username = data.username;

    if (typeof username !== 'string' || !username) {
      errors.username = 'Username is required.';
    } else if (username.length < 3) {
      errors.username = 'Use at least 3 characters.';
    } else if (username.length > 30) {
      errors.username = 'Maximum 30 characters.';
    } else if (!/^[a-z0-9_-]+$/.test(username)) {
      errors.username = 'Use English letters, numbers, _ or -.';
    }

    if (!validEmail(data.email)) {
      errors.email = 'Enter a valid email address.';
    }

    if (
      typeof data.characterName !== 'string' ||
      !data.characterName ||
      [...data.characterName].length > AUTH_RULES.characterNameMax
    ) {
      errors.characterName = 'Enter a character name of 1-40 characters.';
    }
  }

  if (mode === 'login') {
    const identifier = data.identifier;

    if (
      typeof identifier !== 'string' ||
      !(identifier.includes('@')
        ? validEmail(identifier)
        : AUTH_RULES.username.test(identifier))
    ) {
      errors.identifier = 'Enter a valid username or email.';
    }
  }

  const minimumLength = mode === 'register'
    ? AUTH_RULES.passwordMin
    : AUTH_RULES.loginPasswordMin;

  if (
    typeof data.password !== 'string' ||
    [...data.password].length < minimumLength ||
    new TextEncoder().encode(data.password).length >
      AUTH_RULES.passwordMaxBytes
  ) {
    errors.password = mode === 'register'
      ? 'Use at least 8 characters and no more than 72 UTF-8 bytes.'
      : 'Enter a password of no more than 72 UTF-8 bytes.';
  }

  return errors;
}
