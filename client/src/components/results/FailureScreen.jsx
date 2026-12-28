
import { getLevelContent } from '../mission/levelContent';
import ResultLayout from './ResultLayout';
import styles from './ResultLayout.module.css';

const FAILURE_MESSAGES = new Map([
  [
    'PIRATES_ESCAPED',
    {
      levelId: 1,
      message: 'The pirates escaped!',
    },
  ],
  [
    'SHIP_FLOODED',
    {
      levelId: 2,
      message: 'Your ship was flooded!',
    },
  ],
  [
    'SHIP_CRITICAL_DAMAGE',
    {
      levelId: 2,
      message: 'Your ship suffered critical damage!',
    },
  ],
  [
    'PLAYER_INJURED',
    {
      levelId: 2,
      message: 'You were too badly injured to carry on!',
    },
  ],
  [
    'SHIP_DESTROYED',
    {
      levelId: 3,
      message: 'Your ship was destroyed!',
    },
  ],
  [
    'PLAYER_DETECTED',
    {
      levelId: 4,
      message: 'You were detected by the guards!',
    },
  ],
]);

const DEFAULT_FAILURE_MESSAGE =
  'Level failed. Please try again.';

export default function FailureScreen({
  levelId,
  reason,
  onRetry,
  onReturnToStatus,
}) {
  const content = getLevelContent(levelId);

  if (!content) {
    return (
      <p role="alert">
        The mission result could not be displayed.
      </p>
    );
  }

  const failure = FAILURE_MESSAGES.get(reason);

  const failureMessage =
    failure?.levelId === levelId
      ? failure.message
      : DEFAULT_FAILURE_MESSAGE;

  return (
    <ResultLayout
      outcome="failure"
      levelId={levelId}
      missionName={content.title}
      message={failureMessage}
      canReturn={true}
      canRetry={true}
      onReturnToStatus={onReturnToStatus}
      onRetry={onRetry}
    >
      <p className={styles.resultNote}>
        Return to the map or try the mission again.
      </p>
    </ResultLayout>
  );
}
