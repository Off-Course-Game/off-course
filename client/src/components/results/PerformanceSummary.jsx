
import { getPerformanceSummary } from './resultPresentation';
import styles from './PerformanceSummary.module.css';

export default function PerformanceSummary({
  levelId,
  metrics,
}) {
  const summary = getPerformanceSummary(levelId, metrics);

  if (summary.length === 0) {
    return null;
  }

  return (
    <section
      className={styles.summary}
      aria-label="Performance summary"
    >
      <h2 className={styles.title}>
        Performance Summary
      </h2>

      <dl className={styles.metrics}>
        {summary.map((metric) => {
          const showProgress =
            metric.type === 'percentage' &&
            Number.isFinite(metric.value) &&
            metric.value >= 0 &&
            metric.value <= 100;

          return (
            <div
              key={metric.key}
              className={styles.metric}
              data-type={metric.type}
            >
              <dt className={styles.label}>
                {metric.label}
              </dt>

              <dd className={styles.value}>
                {metric.displayValue}
              </dd>

              {showProgress && (
                <progress
                  className={styles.progress}
                  value={metric.value}
                  max={100}
                  aria-label={metric.label}
                />
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}
