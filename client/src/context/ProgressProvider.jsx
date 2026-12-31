import { useEffect, useRef, useState } from "react";
import { ProgressContext } from "./ProgressContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { LEVEL_REGISTRY } from "../game/config/levelRegistry.js";
import { ApiError } from "../utils/authErrors.js";
import { LogoutButton } from "../components/auth/LogoutButton.jsx";

const SAVED_METRICS = {
  1: ["score", "stones"],
  2: ["shipIntegrity", "waterLevel", "shipReady"],
  3: ["shipIntegrity"],
  4: ["mapCollected"],
  5: ["objectiveCompleted"],
};

function hasSavedMetrics(levelId, metrics) {
  if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) {
    return false;
  }

  if (levelId !== 5) {
    return SAVED_METRICS[levelId].every((key) => Object.hasOwn(metrics, key));
  }

  if (Object.hasOwn(metrics, "objectiveCompleted")) {
    return (
      Object.keys(metrics).length === 1 && metrics.objectiveCompleted === true
    );
  }

  // Compatibility with historical Level 5 results.
  return (
    Object.keys(metrics).length === 3 &&
    Number.isInteger(metrics.puzzlesSolved) &&
    metrics.puzzlesSolved >= 0 &&
    metrics.puzzleProgress === 100 &&
    metrics.treasureReady === true
  );
}

function isConsistentProgress(progress) {
  if (
    !progress ||
    !Array.isArray(progress.completedLevels) ||
    !Array.isArray(progress.levelResults)
  ) {
    return false;
  }

  const {
    completedLevels,
    levelResults,
    currentLevel,
    gameCompleted,
    shipState,
  } = progress;

  const count = completedLevels.length;

  if (
    count > 5 ||
    !completedLevels.every((id, index) => id === index + 1) ||
    currentLevel !== Math.min(count + 1, 5) ||
    gameCompleted !== (count === 5) ||
    levelResults.length !== count
  ) {
    return false;
  }

  for (const levelId of completedLevels) {
    const entries = levelResults.filter((entry) => entry?.levelId === levelId);

    if (entries.length !== 1) {
      return false;
    }

    const { metrics } = entries[0];

    if (!hasSavedMetrics(levelId, metrics)) {
      return false;
    }
  }

  if (count < 2) {
    return shipState === null;
  }

  const level2Result = levelResults.find((entry) => entry.levelId === 2);

  return (
    shipState !== null &&
    typeof shipState === "object" &&
    !Array.isArray(shipState) &&
    Object.keys(shipState).length === 1 &&
    Number.isFinite(shipState.shipIntegrity) &&
    shipState.shipIntegrity > 0 &&
    shipState.shipIntegrity <= 100 &&
    shipState.shipIntegrity === level2Result.metrics.shipIntegrity
  );
}

export function ProgressProvider({ children }) {
  const { requestProtected } = useAuth();

  const requestRef = useRef(requestProtected);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    requestRef.current = requestProtected;
  }, [requestProtected]);

  useEffect(() => {
    let active = true;

    async function loadProgress() {
      try {
        const data = await requestRef.current("/game/progress");

        if (!isConsistentProgress(data?.progress)) {
          throw new ApiError("INVALID_RESPONSE");
        }

        if (active) {
          setProgress(data.progress);
        }
      } catch (err) {
        if (active) setError(err);
      }
    }

    loadProgress();

    return () => {
      active = false;
    };
  }, [retry]);

  async function saveCompletedLevel(levelId, result, retry = false) {
    const request = requestProtected;

    async function readValidatedProgress() {
      const data = await request("/game/progress");

      if (!isConsistentProgress(data?.progress)) {
        throw new ApiError("INVALID_RESPONSE");
      }

      return data.progress;
    }

    const body = {
      metrics: Object.fromEntries(
        SAVED_METRICS[levelId].map((key) => [key, result.metrics[key]]),
      ),
    };

    if (levelId === 2) {
      body.shipState = {
        shipIntegrity: result.shipState?.shipIntegrity,
      };
    }
    function acceptConfirmedProgress(updated) {
      if (
        !isConsistentProgress(updated) ||
        !updated.completedLevels.includes(levelId)
      ) {
        return null;
      }

      setProgress(updated);
      return updated;
    }

    // Before retrying, check whether the previous save succeeded.
    if (retry) {
      const latest = await readValidatedProgress();

      const confirmed = acceptConfirmedProgress(latest);

      if (confirmed) {
        return confirmed;
      }

      if (latest.currentLevel !== levelId || latest.gameCompleted) {
        throw new ApiError("LEVEL_LOCKED", 409);
      }
    }

    try {
      const data = await request(`/game/levels/${levelId}/complete`, {
        method: "POST",
        body,
      });

      const confirmed = acceptConfirmedProgress(data.progress);

      if (!confirmed) {
        throw new ApiError("INVALID_RESPONSE");
      }

      return confirmed;
    } catch (error) {
      const uncertain =
        [
          "NETWORK_ERROR",
          "REQUEST_TIMEOUT",
          "INVALID_RESPONSE",
          "LEVEL_ALREADY_COMPLETED",
          "GAME_ALREADY_COMPLETED",
        ].includes(error.code) ||
        error.status === 409 ||
        error.status >= 500;

      if (uncertain) {
        const latest = await readValidatedProgress();

        const confirmed = acceptConfirmedProgress(latest);

        if (confirmed) {
          return confirmed;
        }
      }

      throw error;
    }
  }

  if (error) {
    return (
      <section className="placeholder-page">
        <h1>Could not load progress</h1>
        <button
          onClick={() => {
            setError(null);
            setRetry((value) => value + 1);
          }}
        >
          Try Again
        </button>
        <LogoutButton />
      </section>
    );
  }

  if (!progress) {
    return <p>Loading progress...</p>;
  }

  const levelStatuses = Object.fromEntries(
    Object.keys(LEVEL_REGISTRY).map((id) => [
      id,
      progress.completedLevels.includes(Number(id))
        ? "completed"
        : !progress.gameCompleted && progress.currentLevel === Number(id)
          ? "available"
          : "locked",
    ]),
  );

  return (
    <ProgressContext.Provider
      value={{ progress, levelStatuses, saveCompletedLevel }}
    >
      {children}
    </ProgressContext.Provider>
  );
}
