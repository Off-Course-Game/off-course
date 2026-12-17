
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import LevelInstructions from './LevelInstructions';

const PREVIEW_CONTROLS = [
  { key: 'Arrow Keys', action: 'Move' },
  { key: 'E', action: 'Interact' },
];

const toolbarStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  alignItems: 'center',
  gap: '16px',
  padding: '16px',
  background: '#102626',
};

export default function E04Preview() {
  const [levelId, setLevelId] = useState(1);
  const [isReady, setIsReady] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [lastAction, setLastAction] = useState('');

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#122e2e',
        color: '#f3dfb2',
        fontFamily: 'Georgia, serif',
      }}
    >
      <div style={toolbarStyle}>
        <strong>E04 Development Preview</strong>

        <label>
          Level:{' '}
          <select
            value={levelId}
            onChange={(event) => {
              setLevelId(Number(event.target.value));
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

        <label>
          <input
            type="checkbox"
            checked={isReady}
            onChange={(event) => {
              setIsReady(event.target.checked);
              setLastAction('');
            }}
          />
          Level Ready
        </label>

        <label>
          <input
            type="checkbox"
            checked={showControls}
            onChange={(event) =>
              setShowControls(event.target.checked)
            }
          />
          Show Sample Controls
        </label>
      </div>

      <div
        style={{
          position: 'relative',
          minHeight: 'calc(100vh - 100px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
          padding: '24px',
        }}
      >
        <LevelInstructions
          levelId={levelId}
          isReady={isReady}
          controls={showControls ? PREVIEW_CONTROLS : []}
          onStart={() =>
            setLastAction(`Start requested for mission ${levelId}`)
          }
          onBack={() =>
            setLastAction('Return to menu requested')
          }
        />

        <p
          style={{
            minHeight: '24px',
            textAlign: 'center',
          }}
        >
          {lastAction}
        </p>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <E04Preview />
);
