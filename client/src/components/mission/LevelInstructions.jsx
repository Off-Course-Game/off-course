
import Button from '../ui/Button';
import { getLevelContent } from './levelContent';
import styles from './LevelInstructions.module.css';

export default function LevelInstructions({
  levelId,
  isReady = false,
  onStart,
  onBack,
  controls = [],
}) {
  const content = getLevelContent(levelId);

  return (
    <div className={styles.overlay}>
      <section
        className={styles.panel}
        role="region"
        aria-label="Mission instructions"
      >
        {!content ? (
          <>
            <h2 className={styles.title}>
              Mission Unavailable
            </h2>

            <p role="alert">
              This mission could not be loaded.
            </p>

            <div className={styles.actions}>
              <Button
                variant="teal"
                onClick={onBack}
              >
                Return to Menu
              </Button>
            </div>
          </>
        ) : (
          <>
            <header className={styles.header}>

              <h1 className={styles.title}>
                {content.title}
              </h1>

              <p className={styles.briefing}>
                {content.briefing}
              </p>
            </header>

            <section className={styles.objective}>
              <h2>Your Objective</h2>
              <p>{content.objective}</p>
            </section>

            <section className={styles.instructions}>
              <h2>Mission Instructions</h2>

              <ol className={styles.instructionList}>
                {content.instructions.map(
                  (instruction, index) => (
                    <li key={instruction}>
                      <span
                        className={styles.number}
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>

                      <span>{instruction}</span>
                    </li>
                  )
                )}
              </ol>
            </section>

            {controls.length > 0 && (
              <section className={styles.controls}>
                <h2>Controls</h2>

                <dl>
                  {controls.map(({ key, action }) => (
                    <div
                      key={`${key}-${action}`}
                      className={styles.controlRow}
                    >
                      <dt className={styles.keys}>
                        {key === 'Arrow Keys' ? (
                          <span aria-label="Arrow Keys">
                            <span className={styles.srOnly}>
                              Arrow Keys
                            </span>

                            <span
                              className={styles.keys}
                              aria-hidden="true"
                            >
                              {['↑', '↓', '←', '→'].map(
                                (arrow) => (
                                  <kbd key={arrow}>
                                    {arrow}
                                  </kbd>
                                )
                              )}
                            </span>
                          </span>
                        ) : (
                          <kbd>{key}</kbd>
                        )}
                      </dt>

                      <dd>{action}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <div className={styles.actions}>
              <Button
                variant="teal"
                size="large"
                onClick={onBack}
                disabled={!onBack}
              >
                Return to Menu
              </Button>

              <Button
                variant="parchment"
                size="large"
                disabled={!isReady || !onStart}
                onClick={onStart}
              >
                Start Mission
              </Button>
            </div>

            {!isReady && (
              <p
                className={styles.loadingMessage}
                role="status"
              >
                Preparing mission...
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
