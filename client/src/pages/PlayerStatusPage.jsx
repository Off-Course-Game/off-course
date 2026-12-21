import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth.js";
import { authErrorMessage } from "../utils/authErrors.js";

import PlayerSidebar from "../components/player-status/PlayerSidebar.jsx";
import WorldMap from "../components/player-status/WorldMap.jsx";
// TODO: Enable after SettingsDialog is merged.
// import SettingsDialog from "../components/menus/SettingsDialog.jsx";

import { MOCK_LEVEL_STATUSES } from "../mocks/mockProgress.js";

function PlayerStatusPage() {
  const navigate = useNavigate();

  const { user, requestProtected, refreshSession, logout } = useAuth();

  // Temporary data source until C03 integration.
  const levelStatuses = MOCK_LEVEL_STATUSES;

  const availableStage = Object.keys(levelStatuses).find(
    (id) => levelStatuses[id] === "available",
  );

  const [selectedStage, setSelectedStage] = useState(
    availableStage ? Number(availableStage) : null,
  );

  // TODO: Enable after SettingsDialog is merged.
  // const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Navigate only to an available stage.
  function handleStageSelect(stageId) {
    if (levelStatuses[stageId] !== "available") {
      return;
    }

    setSelectedStage(stageId);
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
        // TODO: Navigate to the instructions page once implemented. onOpenInstructions={() => navigate("/instructions")}
        onOpenInstructions={() =>
          window.alert("Game instructions are not available yet.")
        }
        // TODO: Enable after SettingsDialog is merged.
        // onOpenSettings={() => setIsSettingsOpen(true)}
        onLogout={handleLogout}
      />

      <WorldMap
        levelStatuses={levelStatuses}
        selectedStage={selectedStage}
        onStageSelect={handleStageSelect}
      />

      {/* TODO: Enable after SettingsDialog is merged. */}
      {/*
      {isSettingsOpen && (
        <SettingsDialog
            onClose={() => setIsSettingsOpen(false)}
        />
    )}
    */}
    </div>
  );
}

export default PlayerStatusPage;
