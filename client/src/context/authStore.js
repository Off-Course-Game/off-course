import { ApiError } from '../utils/authErrors.js';
import { isUncertainOutcome } from '../utils/apiErrors.js';
import { normalizeCredentials, validateAuth } from '../utils/authValidation.js';

export function createAuthStore(service) {

  const listeners = new Set();
  const sessionListeners = new Set();

  let state = { status: 'checking', user: null, error: null, revision: 0 };
  let pending = null;
  let recoveryIdentity = null;

  let externalSyncPending = false;

  function publish(patch) {
    state = { ...state, ...patch };
    listeners.forEach(listener => listener());
  }

  function clear(status, error = null) {
    publish({ status, user: null, error, revision: state.revision + 1 });
  }

  function assertExpectedUser(user) {
    if (
      recoveryIdentity !== null &&
      user[recoveryIdentity.field] !== recoveryIdentity.value
    ) {
      throw new ApiError('SESSION_USER_MISMATCH');
    }
  }

  function accept(user) {
    const revision = state.user?.id === user.id ? state.revision : state.revision + 1;
    recoveryIdentity = null;
    publish({ status: 'authenticated', user, error: null, revision });
  }

  function begin(kind, action) {
    if (pending) throw new ApiError('AUTH_BUSY');
    const operation = { kind };
    pending = operation;
    return Promise.resolve()
      .then(action)
      .finally(async () => {
        if (pending !== operation) return;
        pending = null;
        if (kind !== 'refresh') {
          sessionListeners.forEach(listener => listener());
          if (externalSyncPending) {
            externalSyncPending = false;
            await syncExternalSession();
          }
        }
      });
  }

  async function refreshSession() {
    if (pending || ['loggingOut', 'logoutFailed'].includes(state.status)) return;
    const revision = state.revision;
    if (state.status !== 'authenticated') publish({ status: 'checking', error: null });
    return begin('refresh', async () => {
      try {
        const user = await service.me();
        if (state.revision !== revision) return;
        assertExpectedUser(user);
        accept(user);
      } catch (error) {
        if (state.revision !== revision) return;
        if (error.status === 401) {
          clear(
            'anonymous',
            recoveryIdentity !== null ? new ApiError('AUTH_OUTCOME_UNCERTAIN') : null
          );
        } else {
          clear('sessionError', error);
        }
      }
    });
  }

  async function syncExternalSession() {
    if (pending && pending.kind !== 'refresh') {
      externalSyncPending = true;
      return;
    }
    if (state.status === 'logoutFailed') return;

    if (pending?.kind === 'refresh') {
      pending = null;
    }

    clear('checking');

    return refreshSession();
  }

  async function authenticate(mode, values) {
    if (pending) throw new ApiError('AUTH_BUSY');
    if (state.status !== 'anonymous') throw new ApiError('AUTH_BUSY');

    const errors = validateAuth(values ?? {}, mode);

    if (Object.keys(errors).length > 0) {
      throw new ApiError(
        'VALIDATION_ERROR',
        400,
        Object.entries(errors).map(([field, message]) => ({
          field,
          message
        }))
      );
    }

    const data = normalizeCredentials(values, mode);

    const expectedIdentity = mode === 'register'
      ? { field: 'username', value: data.username }
      : {
        field: data.identifier.includes('@')
          ? 'email'
          : 'username',
        value: data.identifier
      };

    recoveryIdentity = null;
    clear('authenticating');
    return begin(mode, async () => {
      try {
        const user = await service[mode](values);
        if (externalSyncPending) {
          throw new ApiError('STALE_SESSION');
        }
        accept(user);
        return user;
      } catch (error) {
        if (externalSyncPending) {
          if (isUncertainOutcome(error)) {
            recoveryIdentity = expectedIdentity;
          }
          throw new ApiError('STALE_SESSION');
        }
        if (!isUncertainOutcome(error)) {
          clear('anonymous');
          throw error;
        }
        recoveryIdentity = expectedIdentity;
        try {
          const user = await service.me();
          if (externalSyncPending) {
            throw new ApiError('STALE_SESSION');
          }
          assertExpectedUser(user);
          accept(user);
          return user;
        } catch (verificationError) {
          if (externalSyncPending) {
            throw new ApiError('STALE_SESSION');
          }
          const outcomeError =
            verificationError.code === 'SESSION_USER_MISMATCH'
              ? verificationError
              : new ApiError('AUTH_OUTCOME_UNCERTAIN');
          clear(
            verificationError.status === 401
              ? 'anonymous'
              : 'sessionError',
            outcomeError
          );
          throw outcomeError;
        }
      }
    });
  }

  async function logout() {
    if (!['authenticated', 'logoutFailed', 'sessionError'].includes(state.status)) {
      throw new ApiError('AUTH_BUSY');
    }
    if (pending?.kind === 'refresh') pending = null;
    if (pending) throw new ApiError('AUTH_BUSY');
    recoveryIdentity = null;
    clear('loggingOut');
    return begin('logout', async () => {
      try {
        await service.logout();
        clear('anonymous');
      } catch (error) {
        clear('logoutFailed', error);
        throw error;
      }
    });
  }

  async function requestProtected(path, options, revision = state.revision) {
    if (state.status !== 'authenticated' || revision !== state.revision) throw new ApiError('STALE_SESSION');
    try {
      const data = await service.request(path, options);
      if (state.revision !== revision || state.status !== 'authenticated') throw new ApiError('STALE_SESSION');
      return data;
    } catch (error) {
      if (state.revision !== revision) throw new ApiError('STALE_SESSION');
      if (error.status === 401) clear('anonymous', error);
      throw error;
    }
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    subscribeSessionChanges(listener) {
      sessionListeners.add(listener);
      return () => sessionListeners.delete(listener);
    },
    syncExternalSession,
    getSnapshot: () => state,
    refreshSession,
    login: values => authenticate('login', values),
    register: values => authenticate('register', values),
    logout,
    requestProtected,
  };
}
