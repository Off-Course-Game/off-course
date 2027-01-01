import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth.js";
import { useProgress } from "../hooks/useProgress.js";
import { authErrorMessage } from "../utils/authErrors.js";

import PlayerSidebar from "../components/player-status/PlayerSidebar.jsx";
import WorldMap from "../components/player-status/WorldMap.jsx";
import SettingsDialog from "../components/menus/SettingsDialog.jsx";
import ModalOverlay from "../components/menus/ModalOverlay.jsx";
import OnboardingPage from "./OnboardingPage.jsx";

//import { MOCK_LEVEL_STATUSES } from "../mocks/mockProgress.js";

function PlayerStatusPage() {
  const navigate = useNavigate();

  const { user, requestProtected, refreshSession, logout } = useAuth();

  // Temporary data source until C03 integration.
  // const levelStatuses = MOCK_LEVEL_STATUSES;
  const { levelStatuses } = useProgress();

  const availableStage = Object.keys(levelStatuses).find(
    (id) => levelStatuses[id] === "available",
  );

  const selectedStage = availableStage ? Number(availableStage) : null;

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);

  // Navigate only to an available stage.
  function handleStageSelect(stageId) {
    if (levelStatuses[stageId] !== "available") {
      return;
    }

    // setSelectedStage(stageId);
    navigate(`/gameplay/${stageId}`);
  }

  // Save the character name through the existing API.
  async function handleSaveCharacterName(characterName) {
    try {
      await requestProtected("/users/me", {
        method: "PATCH",
        body: { characterName },
      });

      await refreshSession();

      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: authErrorMessage(error),
      };
    }
  }

  // Log out through the existing authentication system.
  async function handleLogout() {
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (error) {
      window.alert(authErrorMessage(error));
    }
  }

  return (
    <div className="game-screen">
      <PlayerSidebar
        characterName={user?.characterName ?? "Marina"}
        levelStatuses={levelStatuses}
        selectedStage={selectedStage}
        onStageSelect={handleStageSelect}
        onSaveCharacterName={handleSaveCharacterName}
        onOpenInstructions={() => setIsInstructionsOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <WorldMap
        levelStatuses={levelStatuses}
        selectedStage={selectedStage}
        onStageSelect={handleStageSelect}
      />

      {isSettingsOpen && (
        <SettingsDialog onClose={() => setIsSettingsOpen(false)} />
      )}

      {isInstructionsOpen && (
        <ModalOverlay ariaLabel="Game instructions">
          <OnboardingPage onClose={() => setIsInstructionsOpen(false)} />
        </ModalOverlay>
      )}
    </div>
  );
}

export default PlayerStatusPage;
