import { HUD } from "../hud/HUD.jsx";

import PauseMenu from "./PauseMenu.jsx";
import SettingsDialog from "./SettingsDialog.jsx";
import ExitConfirmation from "./ExitConfirmation.jsx";

import { useGameMenus } from "../../hooks/useGameMenus.js";

export default function GameMenuLayer({
  store,
  controller,
  onNavigateHome,
  onRestartReady,
  openInfo,
  settingsContent,
  gameController,
  fullscreenTarget,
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
      <HUD store={store} actions={menus.actions} />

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
