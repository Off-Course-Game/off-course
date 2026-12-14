
import styles from './Panel.module.css';

export default function Panel({
  children,
  variant = 'result',
  className = '',
  contentClassName = '',
  ...rest
}) {
  return (
    <div
      {...rest}
      className={`${styles.panel} ${className}`.trim()}
      data-variant={variant}
    >
      <div
        className={`${styles.content} ${contentClassName}`.trim()}
      >
        {children}
      </div>
    </div>
  );
}
