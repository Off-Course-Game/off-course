
import { useState } from 'react';

import Button from '../ui/Button';
import { getLevelContent } from '../mission/levelContent';
import ResultLayout from './ResultLayout';
import styles from './ResultLayout.module.css';

const SAVE_MESSAGES = new Map([
  ['IDLE', 'Preparing to save your progress...'],
  ['SAVING', 'Saving your progress...'],
  ['SAVED', 'Progress saved successfully.'],
  ['SAVE_FAILED', 'Your progress could not be confirmed.'],
]);

const DEFAULT_SAVE_MESSAGE =
  'Progress confirmation is unavailable.';

export default function SuccessScreen({
  levelId,
  result,
  saveStatus = 'IDLE',
  progress,
  canRetrySave = false,
  onRetrySave,
  onNextLevel,
  onReturnToStatus,
}) {
  const [showExitWarning, setShowExitWarning] =
    useState(false);

  const [previousSaveStatus, setPreviousSaveStatus] =
    useState(saveStatus);

  const [previousLevelId, setPreviousLevelId] =
    useState(levelId);

  if (
    !Object.is(previousSaveStatus, saveStatus) ||
    !Object.is(previousLevelId, levelId)
  ) {
    setPreviousSaveStatus(saveStatus);
    setPreviousLevelId(levelId);
    setShowExitWarning(false);
  }

  const content = getLevelContent(levelId);

  const isSaveFailed = saveStatus === 'SAVE_FAILED';

  const savedResult = Array.isArray(progress?.levelResults)
    ? progress.levelResults.find(
      (entry) => entry?.levelId === levelId
    )
    : undefined;

  const isConfirmed =
    Boolean(content) &&
    saveStatus === 'SAVED' &&
    Array.isArray(progress?.completedLevels) &&
    progress.completedLevels.includes(levelId) &&
    Boolean(savedResult) &&
    (
      levelId === 5
        ? progress.gameCompleted === true &&
        progress.currentLevel === 5
        : progress.gameCompleted === false &&
        progress.currentLevel === levelId + 1
    );

  const canContinue =
    isConfirmed && levelId < 5;

  const canReturn =
    isConfirmed || isSaveFailed;

  const metrics = isConfirmed
    ? savedResult.metrics
    : result?.metrics;

  const saveMessage =
    saveStatus === 'SAVED' && !isConfirmed
      ? DEFAULT_SAVE_MESSAGE
      : SAVE_MESSAGES.get(saveStatus) ??
      DEFAULT_SAVE_MESSAGE;

  function handleReturn() {
    if (typeof onReturnToStatus !== 'function') {
      return;
    }

    if (isSaveFailed) {
      setShowExitWarning(true);
    } else if (isConfirmed) {
      onReturnToStatus();
    }
  }

  function handleRetrySave() {
    if (
      isSaveFailed &&
      canRetrySave &&
      typeof onRetrySave === 'function'
    ) {
      setShowExitWarning(false);
      onRetrySave();
    }
  }

  function handleConfirmExit() {
    if (
      isSaveFailed &&
      showExitWarning &&
      typeof onReturnToStatus === 'function'
    ) {
      setShowExitWarning(false);
      onReturnToStatus();
    }
  }

  if (!content) {
    return (
      <p role="alert">
        The mission result could not be displayed.
      </p>
    );
  }

  const isConfirmingExit =
    isSaveFailed && showExitWarning;

  return (
    <ResultLayout
      outcome="success"
      levelId={levelId}
      missionName={content.title}
      title={
        isConfirmed
          ? 'Level Complete'
          : 'Mission Accomplished'
      }
      message="Well done, captain!"
      metrics={metrics}
      canReturn={canReturn}
      canContinue={canContinue}
      canRetrySave={
        isSaveFailed && canRetrySave
      }
      onReturnToStatus={
        typeof onReturnToStatus === 'function'
          ? handleReturn
          : undefined
      }
      onNextLevel={onNextLevel}
      onRetrySave={
        typeof onRetrySave === 'function'
          ? handleRetrySave
          : undefined
      }
      actions={
        isConfirmingExit ? (
          <>
            <Button
              variant="teal"
              size="large"
              onClick={() => setShowExitWarning(false)}
            >
              Stay Here
            </Button>

            <Button
              variant="burgundy"
              size="large"
              disabled={
                typeof onReturnToStatus !== 'function'
              }
              onClick={handleConfirmExit}
            >
              Leave Anyway
            </Button>
          </>
        ) : undefined
      }
    >
      <p
        role={isSaveFailed ? 'alert' : 'status'}
        className={
          isSaveFailed
            ? `${styles.saveStatus} ${styles.saveStatusError}`
            : styles.saveStatus
        }
      >
        {saveMessage}
      </p>

      {isConfirmingExit && (
        <section aria-label="Exit confirmation">
          <p>
            Your progress has not been confirmed.
            Leaving now may result in losing this
            mission result.
          </p>
        </section>
      )}
    </ResultLayout>
  );
}
