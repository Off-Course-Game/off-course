import styles from './AuthLayout.module.css';

const ASSETS = '/assets/ui';

const LOGO_SRC = '/assets/ui/off-course-logo.png';

export function AuthLayout({ children, mode }) {
  return (
    <main className={styles.stage} data-mode={mode}>

      <div className={styles.composition}>

        <header className={styles.brand}>

          {LOGO_SRC ? (
            <img
              className={styles.logo}
              src={LOGO_SRC}
              alt="OFF COURSE"
            />
          ) : (
            <span className={styles.logoText}>
              OFF COURSE
            </span>
          )}

          <img
            className={styles.divider}
            src={`${ASSETS}/decorations/nautical-divider.png`}
            alt=""
          />

        </header>

        <div className={styles.content}>
          {children}
        </div>

      </div>

    </main>
  );
}
