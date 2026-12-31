import { useState } from 'react';
import styles from './AuthField.module.css';

const ICONS_PATH = '/assets/ui/icons';

const FIELD_ICONS = Object.freeze({
  username: 'icon-user-bronze.png',
  email: 'icon-email-bronze.png',
  identifier: 'icon-email-bronze.png',
  characterName: 'icon-user-bronze.png',
  password: 'icon-lock-bronze.png',
  confirmPassword: 'icon-lock-bronze.png',
});

export function AuthField({
  id,
  name,
  label,
  type = 'text',
  autoComplete,
  value,
  error,
  disabled = false,
  onChange,
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';

  const inputType = isPassword && showPassword
    ? 'text'
    : type;

  const icon = FIELD_ICONS[name];
  const errorId = `${id}-error`;

  return (
    <div
      className={styles.field}
      data-field={name}
    >

      <div
        className={styles.frame}
        data-invalid={Boolean(error)}
        data-disabled={disabled}
      >
        {icon && (
          <img
            className={styles.icon}
            src={`${ICONS_PATH}/${icon}`}
            alt=""
          />
        )}

        <div className={styles.inputArea}>
          <label
            className={styles.label}
            htmlFor={id}
          >
            {label}
          </label>

          <input
            className={styles.input}
            id={id}
            name={name}
            type={inputType}
            autoComplete={autoComplete}
            value={value}
            required
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            placeholder={label}
            onChange={event => onChange(event.target.value)}
          />
        </div>

        {isPassword && (
          <button
            className={styles.eyeButton}
            type="button"
            disabled={disabled}
            aria-label={
              showPassword
                ? `Hide ${label.toLowerCase()}`
                : `Show ${label.toLowerCase()}`
            }
            onClick={() => setShowPassword(old => !old)}
          >
            <img
              src={`${ICONS_PATH}/${
                showPassword
                  ? 'icon-eye-closed-bronze.png'
                  : 'icon-eye-open-bronze.png'
              }`}
              alt=""
            />
          </button>
        )}

      </div>

      <p
        id={errorId}
        className={styles.error}
        aria-live="polite"
      >
        {error && (
          <>
            <span aria-hidden="true">⚠ </span>
            {error}
          </>
        )}
      </p>

    </div>
  );
}
