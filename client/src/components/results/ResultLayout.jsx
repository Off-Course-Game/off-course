import Button from '../ui/Button';
import Panel from '../ui/Panel';

import PerformanceSummary from './PerformanceSummary';
import styles from './ResultLayout.module.css';

const ASSETS = '/assets/ui/results';

export default function ResultLayout({
  outcome,
  title,
  missionName,
  message,
  levelId,
  metrics,
  children,

  onReturnToStatus,
  onNextLevel,
  onRetry,
  onRetrySave,

  canReturn = false,
  canContinue = false,
  canRetry = false,
  canRetrySave = false,

  actions,
}) {
  const isFailure = outcome === 'failure';
  const isSuccess = outcome === 'success';

  const statusIcon = isFailure
    ? 'icon-cross-gold.svg'
    : 'icon-check-gold.svg';

  if (!isSuccess && !isFailure) {
    return null;
  }

  const defaultActions = (
    <>
      <Button
        variant="teal"
        size="large"
        icon={
          <img
            src={`${ASSETS}/icon-map-gold.svg`}
            alt=""
          />
        }
        disabled={
          !canReturn ||
          typeof onReturnToStatus !== 'function'
        }
        onClick={onReturnToStatus}
      >
        Back to Map
      </Button>

      {isSuccess && canRetrySave ? (
        <Button
          variant="parchment"
          size="large"
          icon={
            <img
              src={`${ASSETS}/icon-retry-teal.svg`}
              alt=""
            />
          }
          disabled={typeof onRetrySave !== 'function'}
          onClick={onRetrySave}
        >
          Retry Save
        </Button>
      ) : (
        <>
          {isSuccess &&
            Number.isInteger(levelId) &&
            levelId >= 1 &&
            levelId < 5 && (
              <Button
                variant="parchment"
                size="large"
                icon={
                  <img
                    src={`${ASSETS}/icon-next-teal.svg`}
                    alt=""
                  />
                }
                disabled={
                  !canContinue ||
                  typeof onNextLevel !== 'function'
                }
                onClick={onNextLevel}
              >
                Next Level
              </Button>
            )}

          {isFailure && (
            <Button
              variant="parchment"
              size="large"
              icon={
                <img
                  src={`${ASSETS}/icon-retry-teal.svg`}
                  alt=""
                />
              }
              disabled={
                !canRetry ||
                typeof onRetry !== 'function'
              }
              onClick={onRetry}
            >
              Try Again
            </Button>
          )}
        </>
      )}
    </>
  );

  return (
    <div className={styles.overlay}>
      <Panel
        variant="result"
        className={styles.panel}
        contentClassName={styles.content}
        data-outcome={outcome}
        role="region"
        aria-label="Mission result"
      >
        <div
          className={styles.badge}
          aria-hidden="true"
        >
          <img
            className={styles.compass}
            src={`${ASSETS}/result-compass.webp`}
            alt=""
          />

          <span className={styles.symbol}>
            <img
              src={`${ASSETS}/${statusIcon}`}
              alt=""
            />
          </span>
        </div>

        <header className={styles.header}>
          <h1 className={styles.title}>
            {title ?? (
              isFailure
                ? 'Level Failed'
                : 'Level Complete'
            )}
          </h1>

          <p className={styles.subtitle}>
            {missionName}
          </p>

          {message && (
            <p className={styles.message}>
              {message}
            </p>
          )}
        </header>

        <img
          className={styles.divider}
          src={`${ASSETS}/nautical-divider.webp`}
          alt=""
        />

        <div className={styles.body}>
          {isSuccess && (
            <PerformanceSummary
              levelId={levelId}
              metrics={metrics}
            />
          )}

          {children}
        </div>

        <div className={styles.actions}>
          {actions ?? defaultActions}
        </div>
      </Panel>
    </div>
  );
}
