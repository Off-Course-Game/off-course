
import styles from './Button.module.css';

export default function Button({
  children,
  variant = 'parchment',
  size = 'medium',
  icon = null,
  disabled = false,
  loading = false,
  type = 'button',
  onClick,
  className = '',
  ...rest
}) {
  return (
    <button
      {...rest}
      type={type}
      className={`${styles.button} ${className}`.trim()}
      data-variant={variant}
      data-size={size}
      disabled={disabled || loading}
      aria-busy={loading}
      onClick={onClick}
    >
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : icon ? (
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
      ) : null}

      <span className={styles.label}>
        {children}
      </span>
    </button>
  );
}
