import { useEffect, useRef, useState } from "react";

import Button from "../components/ui/Button.jsx";
import { useAuth } from "../hooks/useAuth.js";
import { isUncertainOutcome } from "../utils/apiErrors.js";

import "./OnboardingPage.css";

const UI = "/assets/ui";
const STATUS_ART = `${UI}/player-status`;

const STAGES = [
  ["The Burning Trail", "Chase the pirates through the town and win back the map."],
  ["Ready to Sail", "Repair the ship, raise the sails and set off."],
  ["Into the Unknown", "Steer through the dangers and drop anchor at the island."],
  ["Behind Enemy Lines", "Slip past the guards and take the missing map piece."],
  ["More Than Gold", "Solve the riddles of the cave and open the treasure."],
];

const CONTROLS = [
  [["←", "↑", "↓", "→"], "Move, climb and steer"],
  [["Shift"], "Run"],
  [["Space"], "Main action: jump, repair, pull"],
  [["E"], "Interact"],
  [["R"], "Special action of the current mission"],
];

function Story() {
  return (
    <div className="onboarding-spread">
      <img
        className="onboarding-captain"
        src={`${UI}/characters/pirate-captain.png`}
        alt=""
      />
      <div className="onboarding-text">
        <p>
          Your father, a pirate captain, is gone, and no one can say how he
          died. In his empty house you find an old compass, and a letter.
        </p>
        <blockquote className="onboarding-quote">
          “If this map has reached you, it means I did not make it back. Trust
          no one, not even the compass. The sea hides more than gold.”
          <footer>— Your father</footer>
        </blockquote>
      </div>
    </div>
  );
}

function Quest() {
  return (
    <div className="onboarding-spread onboarding-spread--quest">
      <img
        className="onboarding-town"
        src={encodeURI(`${STATUS_ART}/stage 1.png`)}
        alt=""
      />
      <div className="onboarding-text">
        <p className="onboarding-quote">“They burned his house. They took the map.”</p>
        <p>
          A hostile crew sets everything on fire and escapes with a piece of the
          treasure map.
        </p>
        <ul className="onboarding-goals">
          <li>Win back the stolen part of the map</li>
          <li>Make the old ship seaworthy and cross the sea</li>
          <li>Recover the missing piece from the pirate fortress</li>
          <li>Find the treasure your father hid</li>
        </ul>
      </div>
    </div>
  );
}

function Journey() {
  return (
    <>
      <ol className="onboarding-route">
        {STAGES.map(([name, description], index) => (
          <li key={name}>
            <img src={encodeURI(`${STATUS_ART}/stage ${index + 1} icon.png`)} alt="" />
            <h3>
              <span>Stage {index + 1}</span>
              {name}
            </h3>
            <p>{description}</p>
          </li>
        ))}
      </ol>
      <p className="onboarding-note">
        Stages open one after another. Your progress is saved when you complete
        a stage; leaving in the middle of one does not save it.
      </p>
    </>
  );
}

function Controls() {
  return (
    <div className="onboarding-spread">
      <img
        className="onboarding-captain onboarding-captain--ready"
        src={`${STATUS_ART}/pirat.png`}
        alt=""
      />
      <div className="onboarding-text">
        <dl className="onboarding-keys">
          {CONTROLS.map(([keys, action]) => (
            <div key={action}>
              <dt>
                {keys.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <p className="onboarding-note">
          Each mission begins with its own short instructions. Use the buttons
          under the game screen to pause, change settings or leave.
        </p>
      </div>
    </div>
  );
}

const PAGES = [
  { title: "The Letter", Content: Story },
  { title: "Your Quest", Content: Quest },
  { title: "The Journey", Content: Journey },
  { title: "Captain's Controls", Content: Controls },
];

function saveErrorMessage(error) {
  if (error?.status === 429) {
    return "Too many attempts. Wait a moment and try again.";
  }
  return "We could not save your progress. Please try again.";
}

// With onClose the pages are replayed from the status screen: the player has
// already completed them, so nothing is saved.
export default function OnboardingPage({ onClose }) {
  const { requestProtected, checkAuth } = useAuth();
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const headingRef = useRef(null);
  const hasMoved = useRef(false);

  // Announce the new page to keyboard and screen reader users.
  useEffect(() => {
    if (hasMoved.current) headingRef.current?.focus();
  }, [index]);

  function goTo(nextIndex) {
    hasMoved.current = true;
    setError("");
    setIndex(nextIndex);
  }

  async function complete() {
    setSaving(true);
    setError("");

    try {
      const data = await requestProtected("/users/me/tutorial", {
        method: "PATCH",
        body: { tutorialCompleted: true },
      });

      if (data?.user?.tutorialCompleted !== true) {
        throw new Error("Tutorial completion was not confirmed.");
      }
    } catch (saveError) {
      // The request may have reached the server: ask before giving up.
      let confirmed = false;

      if (isUncertainOutcome(saveError)) {
        try {
          const data = await requestProtected("/auth/me");
          confirmed = data?.user?.tutorialCompleted === true;
        } catch {
          confirmed = false;
        }
      }

      if (!confirmed) {
        setError(saveErrorMessage(saveError));
        setSaving(false);
        return;
      }
    }

    // Refreshing the user lets the route guard move on to the status screen.
    await checkAuth();
    setSaving(false);
  }

  const { title, Content } = PAGES[index];
  const isLast = index === PAGES.length - 1;
  const isReplay = Boolean(onClose);
  const lastAction = isReplay ? onClose : complete;

  return (
    <section
      className={`onboarding-screen${isReplay ? " onboarding-screen--dialog" : ""}`}
      aria-labelledby="onboarding-title"
    >
      {!isReplay && (
        <img
          className="onboarding-logo"
          src={`${UI}/welcome/logo-off-course.webp`}
          alt="Off Course"
        />
      )}

      <article className="onboarding-panel">
        {isReplay && (
          <button
            type="button"
            className="onboarding-close"
            aria-label="Close instructions"
            onClick={onClose}
          />
        )}

        <header>
          <h1 id="onboarding-title" ref={headingRef} tabIndex={-1}>
            {title}
          </h1>
          <img src={`${UI}/welcome/nautical-divider.webp`} alt="" />
        </header>

        <div className="onboarding-body" key={title}>
          <Content />
        </div>

        {error && (
          <p className="onboarding-error" role="alert">
            {error}
          </p>
        )}

        <nav className="onboarding-nav" aria-label="Introduction pages">
          <Button
            variant="teal"
            className="onboarding-back"
            onClick={() => goTo(index - 1)}
            disabled={index === 0 || saving}
          >
            Back
          </Button>

          <p className="onboarding-steps">
            <span className="onboarding-visually-hidden">
              Page {index + 1} of {PAGES.length}
            </span>
            {PAGES.map((page, step) => (
              <span
                key={page.title}
                aria-hidden="true"
                data-active={step === index}
              />
            ))}
          </p>

          <Button
            variant="parchment"
            onClick={isLast ? lastAction : () => goTo(index + 1)}
            loading={saving}
          >
            {isLast ? (isReplay ? "Close" : "Continue") : "Next"}
          </Button>
        </nav>
      </article>
    </section>
  );
}
