import { AUTH_FIELD_DEFINITIONS } from '../config/authConfig.js';

export class ApiError extends Error {
  constructor(code, status = 0, details = []) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
  }
}

const messages = Object.freeze({
  VALIDATION_ERROR: 'Please check the form fields.',
  INVALID_CREDENTIALS: 'Incorrect username/email or password.',
  USERNAME_TAKEN: 'This username is already taken.',
  DUPLICATE_USERNAME: 'This username is already taken.',
  EMAIL_TAKEN: 'This email is already registered.',
  UNAUTHORIZED: 'Your session is no longer valid. Please sign in.',
  FORBIDDEN: 'This action is not allowed.',
  CSRF_VALIDATION_FAILED: 'The security check failed. Please contact support if it persists.',
  CSRF_NOT_CONFIGURED: 'Authentication is not configured yet.',
  RATE_LIMIT_EXCEEDED: 'Too many requests. Please try again later.',
  NETWORK_ERROR: 'Could not reach the server. Check your connection.',
  REQUEST_TIMEOUT: 'The server did not respond in time. Check your session before retrying.',
  SERVICE_UNAVAILABLE: 'The service is temporarily unavailable.',
  INTERNAL_ERROR: 'Something went wrong. Please try again later.',
  INTERNAL_SERVER_ERROR: 'Something went wrong. Please try again later.',
  INVALID_RESPONSE: 'The server returned an unexpected response.',
  STALE_SESSION: 'The session has changed. Please try again.',
  AUTH_BUSY: 'An authentication request is already in progress.',
  LOGOUT_FAILED: 'Logout could not be confirmed. Retry before continuing.',
  AUTH_OUTCOME_UNCERTAIN: 'The operation could not be confirmed. Your account may already exist. Try signing in.',
  SESSION_USER_MISMATCH: 'An unexpected account was detected. Sign out before continuing.',
});

export function authErrorMessage(error) {
  return Object.hasOwn(messages, error?.code)
    ? messages[error.code] : 'Something went wrong. Please try again.';
}

export function authFieldErrors(error) {
  if (
    ['USERNAME_TAKEN', 'DUPLICATE_USERNAME'].includes(error?.code)
  ) {
    return { username: messages[error.code] };
  }

  if (error?.code === 'EMAIL_TAKEN') {
    return { email: messages.EMAIL_TAKEN };
  }

  if (error?.code !== 'VALIDATION_ERROR') {
    return {};
  }

  const result = {};

  for (const item of error.details ?? []) {
    if (Object.hasOwn(AUTH_FIELD_DEFINITIONS, item?.field)) {
      result[item.field] = 'Please check this value.';
    }
  }

  return result;
}
