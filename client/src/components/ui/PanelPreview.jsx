
import { createRoot } from 'react-dom/client';

import Panel from './Panel';
import Button from './Button';

const sectionStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  width: '100%',
  marginBottom: '32px',
};

const actionsStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: '12px',
};

const inputStyle = {
  boxSizing: 'border-box',
  width: '100%',
  padding: '12px',
  border: '1px solid #c99a52',
  borderRadius: '4px',
  background: '#f3dfb2',
  color: '#30251d',
  font: 'inherit',
};

const headingStyle = {
  margin: 0,
  textAlign: 'center',
};

const textStyle = {
  margin: 0,
  textAlign: 'center',
};

export default function PanelPreview() {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#122e2e',
        color: '#f3dfb2',
        padding: '24px',
        boxSizing: 'border-box',
        fontFamily: 'Georgia, serif',
      }}
    >
      <h1 style={headingStyle}>
        OFF COURSE - Panel Showcase
      </h1>

      <section style={sectionStyle}>
        <h2>1. Nautical</h2>

        <Panel variant="nautical">
          <h2 style={headingStyle}>Welcome Aboard</h2>

          <p style={textStyle}>
            Your adventure begins here.
          </p>

          <div style={actionsStyle}>
            <Button>Start</Button>
            <Button variant="teal">About</Button>
          </div>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>2. Nautical Vertical</h2>

        <Panel variant="nautical-vertical">
          <h2 style={headingStyle}>Form Preview</h2>

          <label>
            Username
            <input
              style={inputStyle}
              placeholder="Username"
            />
          </label>

          <label>
            Character Name
            <input
              style={inputStyle}
              placeholder="Character name"
            />
          </label>

          <div style={actionsStyle}>
            <Button>Continue</Button>
            <Button variant="teal">Back</Button>
          </div>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>3. About</h2>

        <Panel variant="about">
          <h2 style={headingStyle}>OFF COURSE</h2>

          <p style={textStyle}>
            A nautical adventure across five missions.
          </p>

          <p style={textStyle}>
            Explore, discover and find your way.
          </p>

          <div style={actionsStyle}>
            <Button variant="teal">Back</Button>
          </div>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>4. Parchment</h2>

        <Panel variant="parchment">
          <h2 style={headingStyle}>Mission Briefing</h2>

          <p style={textStyle}>
            Follow the clues and complete your mission.
          </p>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>5. Pause</h2>

        <Panel variant="pause">
          <h2 style={headingStyle}>Game Paused</h2>

          <div
            style={{
              ...actionsStyle,
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <Button>Resume</Button>
            <Button variant="teal">Settings</Button>
            <Button variant="burgundy">Exit Game</Button>
          </div>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>6. Profile</h2>

        <Panel variant="profile">
          <h2 style={headingStyle}>Captain</h2>

          <p style={textStyle}>Player Name</p>

          <p style={textStyle}>Level 1</p>

          <p style={textStyle}>
            Missions Completed: 0 / 5
          </p>

          <div style={actionsStyle}>
            <Button variant="teal" size="small">
              View Progress
            </Button>
          </div>
        </Panel>
      </section>

      <section style={sectionStyle}>
        <h2>7. Result</h2>

        <Panel variant="result">
          <h2 style={headingStyle}>Level Complete</h2>

          <p style={textStyle}>
            Well done, Captain!
          </p>

          <p style={textStyle}>
            Performance Summary
          </p>

          <p style={textStyle}>
            Score: 150
          </p>

          <div style={actionsStyle}>
            <Button variant="teal">
              Return to Menu
            </Button>

            <Button>
              Next Level
            </Button>
          </div>
        </Panel>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <PanelPreview />
);
