import { HUD } from "../hud/HUD.jsx";

import PauseMenu from "./PauseMenu.jsx";
import SettingsDialog from "./SettingsDialog.jsx";
import ExitConfirmation from "./ExitConfirmation.jsx";

import { useGameMenus } from "../../hooks/useGameMenus.js";

import LevelInstructions from "../mission/LevelInstructions.jsx";

export default function GameMenuLayer({
  store,
  controller,
  onNavigateHome,
  onRestartReady,
  openInfo,
  settingsContent,
  gameController,
  fullscreenTarget,
  levelTools,
}) {
  const menus = useGameMenus({
    controller,
    onNavigateHome,
    onRestartReady,
    openInfo,
  });

  const isRestartConfirmation = menus.activeMenu === "confirm-restart";

  const isHomeConfirmation = menus.activeMenu === "confirm-home";

  return (
    <>
      <HUD
        store={store}
        actions={menus.actions}
        showInteractionPrompt
        levelTools={levelTools}
      />
      {menus.activeMenu === "pause" && (
        <PauseMenu
          onResume={menus.resumeGame}
          onRestart={menus.requestRestart}
          onExit={menus.requestHomeFromPause}
          busy={menus.busy}
        />
      )}

      {menus.activeMenu === "settings" && (
        <SettingsDialog
          onClose={menus.closeSettings}
          busy={menus.busy}
          gameController={gameController}
          fullscreenTarget={fullscreenTarget}
        >
          {settingsContent}
        </SettingsDialog>
      )}

      {menus.activeMenu === "info" && (
        <LevelInstructions
          levelId={controller.getState().levelId}
          readOnly={true}
          busy={menus.busy}
          onBack={menus.closeInfo}
        />
      )}

      {(isRestartConfirmation || isHomeConfirmation) && (
        <ExitConfirmation
          title={isRestartConfirmation ? "Restart Level?" : "Exit Level?"}
          message={
            isRestartConfirmation
              ? "Are you sure you want to restart this level? Your current level progress will be lost."
              : "Are you sure you want to exit this level? Your current level progress will not be saved."
          }
          confirmLabel={isRestartConfirmation ? "Restart" : "Confirm Exit"}
          onConfirm={menus.confirmAction}
          onCancel={menus.cancelConfirmation}
          busy={menus.busy}
        />
      )}

      {menus.error && <p role="alert">{menus.error}</p>}
    </>
  );
}
