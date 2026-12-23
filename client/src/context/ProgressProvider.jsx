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
  5: ["puzzlesSolved", "puzzleProgress", "treasureReady"],
};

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

        if (!data.progress || !Array.isArray(data.progress.completedLevels)) {
          throw new Error("Invalid progress");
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
        !updated?.completedLevels?.includes(levelId) ||
        !updated.levelResults?.some((entry) => entry.levelId === levelId)
      ) {
        return null;
      }

      setProgress(updated);
      return updated;
    }

    // Before retrying, check whether the previous save succeeded.
    if (retry) {
      const { progress: latest } = await request("/game/progress");

      const confirmed = acceptConfirmedProgress(latest);

      if (confirmed) return confirmed;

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
        ].includes(error.code) || error.status >= 500;

      if (uncertain) {
        const { progress: latest } = await request("/game/progress");

        const confirmed = acceptConfirmedProgress(latest);

        if (confirmed) return confirmed;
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
