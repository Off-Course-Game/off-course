import Button from '../ui/Button';
import Panel from '../ui/Panel';

import { getVictorySummary } from './victoryPresentation';
import styles from './VictoryScreen.module.css';

const ASSETS = '/assets/ui/results';
const UI_ASSETS = '/assets/ui';
const VICTORY_ASSETS = '/assets/ui/victory';

export default function VictoryScreen({
  progress,
  onReturnToStatus,
}) {
  const summary = getVictorySummary(progress);

  if (!summary) {
    return null;
  }

  const { achievements, metrics } = summary;

  return (
    <section className={styles.screen} aria-label="Victory screen">
      <div className={styles.layout}>
        <div className={styles.main}>
          <img
            className={styles.logo}
            src={`${UI_ASSETS}/off-course-logo.webp`}
            alt="Off Course"
          />

          <Panel
            variant="result"
            className={styles.panel}
            contentClassName={styles.content}
          >
            <div className={styles.badge} aria-hidden="true">
              <img
                className={styles.compass}
                src={`${ASSETS}/result-compass.webp`}
                alt=""
              />
            </div>

            <header className={styles.header}>
              <h1 className={styles.title}>Journey Complete</h1>

              <p className={styles.subtitle}>
                You uncovered the truth beyond the treasure.
              </p>
            </header>

            <img
              className={styles.divider}
              src={`${ASSETS}/nautical-divider.webp`}
              alt=""
            />

            <div className={styles.columns}>
              <section className={styles.achievements}>
                <h2>Achievements</h2>

                <ul className={styles.achievementList}>
                  {achievements.map((achievement) => (
                    <li
                      key={achievement.key}
                      className={styles.achievement}
                    >
                      <img
                        src={`${VICTORY_ASSETS}/${achievement.icon}`}
                        alt=""
                      />
                      <span>{achievement.label}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className={styles.metrics}>
                <h2>Final Metrics</h2>

                <dl className={styles.metricList}>
                  {metrics.map((metric) => (
                    <div
                      key={metric.key}
                      className={styles.metric}
                    >
                      <dt>
                        <img
                          src={`${VICTORY_ASSETS}/${metric.icon}`}
                          alt=""
                        />
                        <span>
                          {metric.key === 'shipIntegrity'
                            ? 'Ship Integrity (Level 3)'
                            : metric.label}
                        </span>
                      </dt>

                      <dd>{metric.displayValue}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>

            <div className={styles.actions}>
              <Button
                variant="parchment"
                size="large"
                onClick={onReturnToStatus}
                disabled={typeof onReturnToStatus !== 'function'}
              >
                Return to Map
              </Button>
            </div>
          </Panel>
        </div>

        <div className={styles.artwork}>
          <img
            className={styles.character}
            src={`${UI_ASSETS}/character-concept.png`}
            alt=""
            aria-hidden="true"
          />

          <img
            className={styles.treasure}
            src={`${VICTORY_ASSETS}/treasure-open.webp`}
            alt="The discovered treasure"
          />
        </div>
      </div>
    </section>
  );
}
