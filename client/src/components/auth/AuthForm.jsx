import { useId, useRef, useState } from 'react';

import { useAuth } from '../../hooks/useAuth.js';

import {
  AUTH_FORM_FIELDS,
  AUTH_FIELD_DEFINITIONS,
} from '../../config/authConfig.js';

import { validateAuth } from '../../utils/authValidation.js';

import {
  authErrorMessage,
  authFieldErrors,
} from '../../utils/authErrors.js';

import Button from '../ui/Button.jsx';
import Panel from '../ui/Panel.jsx';

import { AuthField } from './AuthField.jsx';
import { AuthSessionNotice } from './AuthSessionNotice.jsx';

import styles from './AuthForm.module.css';

const ASSETS = '/assets/ui';

export function AuthForm({
  mode,
  alternateAction,
  onAuthenticated,
  onHome,
}) {
  const register = mode === 'register';
  const auth = useAuth();
  const id = useId();
  const submitting = useRef(false);

  const names = AUTH_FORM_FIELDS[mode];

  const [values, setValues] = useState(() =>
    Object.fromEntries(
      Object.keys(AUTH_FIELD_DEFINITIONS)
        .map(name => [name, ''])
    )
  );

  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const busy = loading || auth.status === 'authenticating';

  function updateField(name, value) {
    setValues(old => ({
      ...old,
      [name]: value,
    }));

    setErrors(old => ({
      ...old,
      [name]: undefined,
      ...(name === 'password'
        ? { confirmPassword: undefined }
        : {}),
    }));

    setMessage('');
  }

  async function submit(event) {
    event.preventDefault();

    if (
      submitting.current ||
      auth.status !== 'anonymous'
    ) {
      return;
    }

    const validation = validateAuth(values, mode);

    if (
      register &&
      (!values.confirmPassword ||
        values.password !== values.confirmPassword)
    ) {
      validation.confirmPassword = 'Passwords do not match.';
    }

    setErrors(validation);
    setMessage('');

    if (Object.keys(validation).length) return;

    submitting.current = true;
    setLoading(true);

    const enteredFullscreen = !document.fullscreenElement;

    if (enteredFullscreen) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }

    let user;

    try {
      user = await auth[mode](values);
    } catch (error) {
      const fieldErrors = authFieldErrors(error);

      const visibleErrors = Object.fromEntries(
        Object.entries(fieldErrors).filter(
          ([name]) => names.includes(name)
        )
      );

      setErrors(visibleErrors);

      setMessage(
        Object.keys(visibleErrors).length
          ? ''
          : authErrorMessage(error)
      );
    } finally {
      setValues(old => ({
        ...old,
        password: '',
        confirmPassword: '',
      }));

      submitting.current = false;
      setLoading(false);
    }

    if (!user && enteredFullscreen && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    if (user) onAuthenticated?.(user);
  }

  const systemMessage =
    message ||
    (auth.error?.code === 'AUTH_OUTCOME_UNCERTAIN'
      ? authErrorMessage(auth.error)
      : '');

  const showForm = [
    'anonymous',
    'authenticating',
  ].includes(auth.status);

  return (
    <Panel
      variant="nautical-vertical"
      className={styles.panel}
      contentClassName={styles.panelContent}
      data-auth-mode={mode}
    >
      <header className={styles.heading}>
        <h1 className={styles.title}>
          {register ? 'Create Account' : 'Sign In'}
        </h1>

        <div className={styles.subtitle}>
          <img
            src={`${ASSETS}/decorations/ornament-left-gold.png`}
            alt=""
          />

          <span>
            {register
              ? 'Begin your voyage'
              : 'Welcome back, captain'}
          </span>

          <img
            src={`${ASSETS}/decorations/ornament-right-gold.png`}
            alt=""
          />
        </div>
      </header>

      {showForm ? (
        <form
          className={styles.form}
          noValidate
          onSubmit={submit}
          aria-busy={busy}
        >
          <div className={styles.fields}>
            {names.map(name => {
              const field = AUTH_FIELD_DEFINITIONS[name];

              return (
                <AuthField
                  key={name}
                  id={`${id}-${name}`}
                  name={name}
                  label={field.label}
                  type={field.type}
                  autoComplete={
                    name === 'password'
                      ? (register
                          ? 'new-password'
                          : 'current-password')
                      : field.autoComplete
                  }
                  value={values[name] ?? ''}
                  error={errors[name]}
                  disabled={busy}
                  onChange={value => updateField(name, value)}
                />
              );
            })}
          </div>

          <div
            className={styles.systemMessage}
            role="alert"
          >
            {systemMessage}
          </div>

          <div className={styles.actions}>
            <Button
              className={styles.primaryButton}
              variant="teal"
              size="large"
              type="submit"
              loading={busy}
              disabled={auth.status !== 'anonymous'}
              icon={
                <img
                  src={`${ASSETS}/icons/${
                    register
                      ? 'icon-register-gold.png'
                      : 'icon-login-gold.png'
                  }`}
                  alt=""
                />
              }
            >
              {register ? 'Create Account' : 'Sign In'}
            </Button>

            {alternateAction && (
              <Button
                className={styles.secondaryButton}
                variant="parchment"
                size="medium"
                type="button"
                disabled={busy}
                onClick={alternateAction}
              >
                {register ? 'Sign In' : 'Create Account'}
              </Button>
            )}
          </div>
        </form>
      ) : (
        auth.isAuthenticated
          ? <p role="status">Signed in.</p>
          : <AuthSessionNotice />
      )}

      {onHome && auth.status === 'anonymous' && (
        <button
          className={styles.homeLink}
          type="button"
          disabled={busy}
          onClick={onHome}
        >
          Back to Home
        </button>
      )}
    </Panel>
  );
}
