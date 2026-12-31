import { useAuth } from '../../hooks/useAuth.js';
import { authErrorMessage } from '../../utils/authErrors.js';

import Button from '../ui/Button.jsx';

import styles from './AuthSessionNotice.module.css';

export function AuthSessionNotice() {
  const {
    status,
    error,
    refreshSession,
    logout,
  } = useAuth();

  if (status === 'logoutFailed') {
    return (
      <div className={styles.notice} role="alert">

        <h2 className={styles.errorTitle}>
          Sign out failed
        </h2>

        <p className={styles.description}>
          Logout could not be confirmed.
          Access remains blocked.
        </p>

        <p className={styles.error}>
          {authErrorMessage(error)}
        </p>

        <Button
          variant="burgundy"
          onClick={() => logout().catch(() => {})}
        >
          Retry logout
        </Button>

      </div>
    );
  }

  if (status === 'sessionError') {
    return (
      <div className={styles.notice} role="alert">

        <h2 className={styles.errorTitle}>
          Connection interrupted
        </h2>

        <p className={styles.error}>
          {authErrorMessage(error)}
        </p>

        <div className={styles.actions}>

          <Button
            variant="teal"
            onClick={() => refreshSession()}
          >
            Check session
          </Button>

          <Button
            variant="burgundy"
            onClick={() => logout().catch(() => {})}
          >
            Sign out
          </Button>

        </div>

      </div>
    );
  }

  const messages = {
    checking: 'Checking session…',
    authenticating: 'Signing in…',
    loggingOut: 'Signing out…',
  };

  if (!messages[status]) return null;

  return (
    <div
      className={styles.notice}
      role="status"
      aria-busy="true"
    >
      <span
        className={styles.spinner}
        aria-hidden="true"
      />

      <p className={styles.description}>
        {messages[status]}
      </p>
    </div>
  );
}
