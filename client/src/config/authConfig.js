// Draft based on integration-contracts v1.0.1. Verify against current D01.
export const AUTH_ENDPOINTS = Object.freeze({
  register: '/auth/register',
  login: '/auth/login',
  logout: '/auth/logout',
  me: '/auth/me',
});

export const AUTH_RULES = Object.freeze({
  username: /^[a-z0-9_-]{3,30}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  emailMax: 254,
  characterNameMax: 40,
  passwordMin: 8,
  loginPasswordMin: 1,
  passwordMaxBytes: 72,
});

export const AUTH_REQUEST_FIELDS = Object.freeze({
  register: Object.freeze([
    'username',
    'email',
    'characterName',
    'password'
  ]),
  login: Object.freeze([
    'identifier',
    'password'
  ]),
});

export const AUTH_FORM_FIELDS = Object.freeze({
  register: Object.freeze([
    ...AUTH_REQUEST_FIELDS.register,
    'confirmPassword'
  ]),
  login: AUTH_REQUEST_FIELDS.login,
});

export const AUTH_FIELD_DEFINITIONS = Object.freeze({
  username: {
    label: 'Username',
    type: 'text',
    autoComplete: 'username',
  },
  email: {
    label: 'Email',
    type: 'email',
    autoComplete: 'email',
  },
  identifier: {
    label: 'Username or email',
    type: 'text',
    autoComplete: 'username',
  },
  characterName: {
    label: 'Character name',
    type: 'text',
    autoComplete: 'off',
  },
  password: {
    label: 'Password',
    type: 'password',
  },
  confirmPassword: {
    label: 'Confirm password',
    type: 'password',
    autoComplete: 'new-password',
  },
});

// Provisional timings; coordinate request timeout with E06.
export const REQUEST_TIMEOUT_MS = 15000;
export const SESSION_CHECK_INTERVAL_MS = 60000;
