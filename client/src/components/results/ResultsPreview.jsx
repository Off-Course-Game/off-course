import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import FailureScreen from './FailureScreen';
import SuccessScreen from './SuccessScreen';
import VictoryScreen from './VictoryScreen';

const SAMPLE_METRICS = {
  1: {
    score: 150,
    stones: 3,
  },
  2: {
    shipIntegrity: 85,
    waterLevel: 10,
    shipReady: true,
  },
  3: {
    shipIntegrity: 75,
  },
  4: {
    mapCollected: true,
  },
  5: {
    puzzlesSolved: 4,
    puzzleProgress: 100,
    treasureReady: true,
  },
};

const SAVE_STATUSES = [
  'IDLE',
  'SAVING',
  'SAVED',
  'SAVE_FAILED',
];

const FAILURE_REASONS = {
  1: ['PIRATES_ESCAPED', 'UNKNOWN'],

  2: [
    'SHIP_FLOODED',
    'SHIP_CRITICAL_DAMAGE',
    'UNKNOWN',
  ],

  3: ['SHIP_DESTROYED', 'UNKNOWN'],

  4: ['PLAYER_DETECTED', 'UNKNOWN'],

  5: ['UNKNOWN'],
};

function createSampleProgress(levelId) {
  const completedLevels = Array.from(
    { length: levelId },
    (_, index) => index + 1
  );

  const completedAt = new Date().toISOString();

  return {
    currentLevel: Math.min(levelId + 1, 5),
    completedLevels,

    shipState:
      levelId >= 2
        ? { shipIntegrity: 85 }
        : null,

    levelResults: completedLevels.map((id) => ({
      levelId: id,
      completedAt,
      metrics: SAMPLE_METRICS[id],
    })),

    gameCompleted: levelId === 5,
    updatedAt: completedAt,
  };
}

export default function ResultsPreview() {
  const [levelId, setLevelId] = useState(3);
  const [outcome, setOutcome] = useState('success');
  const [saveStatus, setSaveStatus] = useState('SAVED');
  const [canRetrySave, setCanRetrySave] = useState(true);
  const [validProgress, setValidProgress] = useState(true);
  const [lastAction, setLastAction] = useState('');

  const [failureReason, setFailureReason] =
    useState('SHIP_DESTROYED');

  const result = {
    metrics: SAMPLE_METRICS[levelId],

    ...(levelId === 2
      ? { shipState: { shipIntegrity: 85 } }
      : {}),
  };

  const progress =
    saveStatus === 'SAVED' && validProgress
      ? createSampleProgress(levelId)
      : undefined;

  function handleRetrySave() {
    setLastAction('Retry Save requested');
    setSaveStatus('SAVING');
  }

  return (
    <main
      style={{
        height: '100dvh',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        background: '#102c2d',
        color: '#f3dfb2',
        fontFamily: 'Georgia, serif',
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          padding: '14px',
          flexShrink: 0,
        }}
      >
        <strong>E04 Results Preview</strong>

        {outcome !== 'victory' && (
          <label>
            Level:{' '}
            <select
              value={levelId}
              onChange={(event) => {
                const nextLevelId =
                  Number(event.target.value);

                setLevelId(nextLevelId);

                setFailureReason(
                  FAILURE_REASONS[nextLevelId][0]
                );

                setLastAction('');
              }}
            >
              {[1, 2, 3, 4, 5].map((id) => (
                <option key={id} value={id}>
                  Mission {id}
                </option>
              ))}
            </select>
          </label>
        )}

        <label>
          Outcome:{' '}
          <select
            value={outcome}
            onChange={(event) => {
              setOutcome(event.target.value);
              setLastAction('');
            }}
          >
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="victory">Victory</option>
          </select>
        </label>

        {outcome === 'success' && (
          <>
            <label>
              Save Status:{' '}
              <select
                value={saveStatus}
                onChange={(event) => {
                  setSaveStatus(event.target.value);
                  setLastAction('');
                }}
              >
                {SAVE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <input
                type="checkbox"
                checked={canRetrySave}
                onChange={(event) => {
                  setCanRetrySave(event.target.checked);
                }}
              />
              Allow Retry Save
            </label>

            <label>
              <input
                type="checkbox"
                checked={validProgress}
                onChange={(event) => {
                  setValidProgress(event.target.checked);
                }}
              />
              Valid Server Progress
            </label>
          </>
        )}

        {outcome === 'failure' && (
          <label>
            Failure Reason:{' '}
            <select
              value={failureReason}
              onChange={(event) => {
                setFailureReason(event.target.value);
                setLastAction('');
              }}
            >
              {FAILURE_REASONS[levelId].map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </label>
        )}

        <span
          role="status"
          style={{
            flexBasis: '100%',
            textAlign: 'center',
          }}
        >
          {lastAction || 'Development preview - mock data'}
        </span>
      </header>

      <div
        style={{
          position: 'relative',
          flex: '1 1 0',
          minHeight: 0,
          background: '#214342',
        }}
      >
        {outcome === 'victory' ? (
          <VictoryScreen
            progress={createSampleProgress(5)}
            onReturnToStatus={() => {
              setLastAction('Return to Map requested');
            }}
          />
        ) : outcome === 'success' ? (
          <SuccessScreen
            key={`${levelId}-${saveStatus}`}
            levelId={levelId}
            result={result}
            saveStatus={saveStatus}
            progress={progress}
            canRetrySave={canRetrySave}
            onRetrySave={handleRetrySave}
            onNextLevel={() => {
              setLastAction(
                `Next Level requested: ${levelId + 1}`
              );
            }}
            onReturnToStatus={() => {
              setLastAction('Back to Map requested');
            }}
          />
        ) : (
          <FailureScreen
            levelId={levelId}
            reason={failureReason}
            onReturnToStatus={() => {
              setLastAction('Back to Map requested');
            }}
            onRetry={() => {
              setLastAction('Try Again requested');
            }}
          />
        )}
      </div>
    </main>
  );
}

createRoot(
  document.getElementById('root')
).render(<ResultsPreview />);
