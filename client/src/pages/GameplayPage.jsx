import { Navigate, useNavigate, useParams } from "react-router-dom";

import { STAGES } from "../components/player-status/stageData.js";
//import { MOCK_LEVEL_STATUSES } from "../mocks/mockProgress.js";
import { useProgress } from "../hooks/useProgress.js";
import GameScreen from "../game/components/GameScreen.jsx";

import { useRef, useState } from "react";

import FailureScreen from "../components/results/FailureScreen.jsx";
import SuccessScreen from "../components/results/SuccessScreen.jsx";
import VictoryScreen from "../components/results/VictoryScreen.jsx";
import GameplayResultBackdrop from "../components/results/GameplayResultBackdrop.jsx";

function GameplayPage() {
  const { levelId } = useParams();

  return <GameplayLevel key={levelId} levelId={levelId} />;
}

function GameplayLevel({ levelId }) {
  const navigate = useNavigate();

  const [outcome, setOutcome] = useState(null);

  const stage = STAGES.find((stage) => String(stage.id) === levelId);

  const [saveStatus, setSaveStatus] = useState("IDLE");
  const [canRetrySave, setCanRetrySave] = useState(false);

  const savingRef = useRef(false);
  const handledAttempt = useRef(null);
  const introSeen = useRef(false);

  const { progress, levelStatuses, saveCompletedLevel } = useProgress();

  async function saveOutcome(completion, retry = false) {
    if (savingRef.current) return;

    savingRef.current = true;
    setSaveStatus("SAVING");
    setCanRetrySave(false);

    try {
      await saveCompletedLevel(completion.levelId, completion.result, retry);

      setSaveStatus("SAVED");

    } catch (error) {
      setSaveStatus("SAVE_FAILED");

      const isTemporaryError =
        error.status >= 500 ||
        ["NETWORK_ERROR", "REQUEST_TIMEOUT", "INVALID_RESPONSE"].includes(
          error.code,
        );

      const isBlockedError =
        [400, 401, 403, 429].includes(error.status) ||
        error.code === "STALE_SESSION";

      setCanRetrySave(isTemporaryError && !isBlockedError);

      console.error("Progress save failed:", error);
    } finally {
      savingRef.current = false;
    }

  }

  function handleOutcome(nextOutcome) {
    if (handledAttempt.current === nextOutcome.attemptId) return;

    handledAttempt.current = nextOutcome.attemptId;
    setOutcome(nextOutcome);

    if (nextOutcome.type === "success") {
      void saveOutcome(nextOutcome);
    }
  }

  if (outcome?.type === "success" && outcome.levelId === stage?.id) {
    if (saveStatus === "SAVED" && progress.gameCompleted) {
      return (
        <section className="gameplay-result">
          <GameplayResultBackdrop imageSrc={outcome.backgroundImage} />
          <VictoryScreen
            progress={progress}
            onReturnToStatus={() => navigate("/status", { replace: true })}
          />
        </section>
      );
    }

    if (stage.id === 5 && (saveStatus === "IDLE" || saveStatus === "SAVING")) {
      return (
        <section className="gameplay-result">
          <GameplayResultBackdrop imageSrc={outcome.backgroundImage} />
          <section className="placeholder-page" role="status">
            <h1>Saving your journey...</h1>
          </section>
        </section>
      );
    }

    if (saveStatus === "SAVED" && progress.currentLevel !== stage.id + 1) {
      return <Navigate to="/status" replace />;
    }

    return (
      <section className="gameplay-result">
        <GameplayResultBackdrop imageSrc={outcome.backgroundImage} />
        <SuccessScreen
          levelId={stage.id}
          result={outcome.result}
          progress={progress}
          saveStatus={saveStatus}
          canRetrySave={canRetrySave}
          onRetrySave={() => saveOutcome(outcome, true)}
          onNextLevel={() =>
            navigate(`/gameplay/${progress.currentLevel}`, {
              replace: true,
            })
          }
          onReturnToStatus={() => navigate("/status", { replace: true })}
        />
      </section>
    );
  }

  // Temporary progress validation until C03 integration.
  if (
    !stage ||
    /*MOCK_LEVEL_STATUSES*/ levelStatuses[stage.id] !== "available"
  ) {
    return <Navigate to="/status" replace />;
  }

  if (outcome?.type === "failure" && outcome.levelId === stage?.id) {
    return (
      <section className="gameplay-result">
        <GameplayResultBackdrop imageSrc={outcome.backgroundImage} />
        <FailureScreen
          levelId={stage.id}
          reason={outcome.reason}
          onRetry={() => setOutcome(null)}
          onReturnToStatus={() => navigate("/status", { replace: true })}
        />
      </section>
    );
  }

  return (
    <GameScreen
      key={stage.id}
      levelId={stage.id}
      shipIntegrity={progress.shipState?.shipIntegrity}
      onOutcome={handleOutcome}
      introSeenRef={introSeen}
    />
  );
}

export default GameplayPage;
