
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { GAME_STATES } from "../game/config/gameStates.js";

export function useGameMenus({
    controller,
    onNavigateHome,
    onRestartReady,
    openInfo
}) {
    const [activeMenu, setActiveMenu] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    // Remember whether a dialog paused a running game.
    const resumeAfterDialog = useRef(false);

    // Remember where confirmation was opened from.
    const confirmationContext = useRef(null);


    async function pauseIfRunning() {
        const state = controller.getState().state;

        if (state === GAME_STATES.RUNNING) {
            const result = await controller.pauseLevel();

            if (!result.ok) {
                throw new Error(result.code);
            }

            return true;
        }

        if (
            state === GAME_STATES.PAUSED ||
            state === GAME_STATES.READY
        ) {
            return false;
        }

        throw new Error("INVALID_STATE");
    }


    async function openPause() {
        if (busy || activeMenu) return;

        setBusy(true);
        setError("");

        try {
            await pauseIfRunning();
            setActiveMenu("pause");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function resumeGame() {
        if (busy) return;

        setBusy(true);
        setError("");

        try {
            const result = await controller.resumeLevel();

            if (!result.ok) {
                throw new Error(result.code);
            }

            resumeAfterDialog.current = false;
            setActiveMenu(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function openDialog(menu) {
        if (busy || activeMenu) return;

        setBusy(true);
        setError("");

        try {
            resumeAfterDialog.current = await pauseIfRunning();
            setActiveMenu(menu);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    function openSettings() {
        return openDialog("settings");
    }

    function openInstructions() {
        return openDialog("info");
    }

    async function closeDialog() {
        if (busy) return;

        setBusy(true);

        try {
            if (resumeAfterDialog.current) {
                const result = await controller.resumeLevel();

                if (!result.ok) {
                    throw new Error(result.code);
                }
            }

            resumeAfterDialog.current = false;
            setActiveMenu(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    function requestRestart() {
        if (busy) return;

        confirmationContext.current = {
            action: "restart",
            returnToPause: true,
            resumeOnCancel: false
        };

        setActiveMenu("confirm-restart");
    }

    function requestHomeFromPause() {
        if (busy) return;

        confirmationContext.current = {
            action: "home",
            returnToPause: true,
            resumeOnCancel: false
        };

        setActiveMenu("confirm-home");
    }

    async function requestHomeFromHUD() {
        if (busy || activeMenu) return;

        setBusy(true);
        setError("");

        try {
            const wasRunning = await pauseIfRunning();

            confirmationContext.current = {
                action: "home",
                returnToPause: false,
                resumeOnCancel: wasRunning
            };

            setActiveMenu("confirm-home");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function cancelConfirmation() {
        if (busy) return;

        const context = confirmationContext.current;
        confirmationContext.current = null;

        // resumeOnCancel and returnToPause are mutually exclusive:
        // resumeOnCancel is only set when the dialog was opened directly
        // from the HUD (returnToPause=false). resumeGame sets activeMenu
        // to null, so we only set it here when not resuming.
        if (context?.resumeOnCancel) {
            await resumeGame();
        } else {
            setActiveMenu(context?.returnToPause ? "pause" : null);
        }
    }

    async function confirmAction() {
        if (busy) return;

        const context = confirmationContext.current;

        if (!context) return;

        setBusy(true);
        setError("");

        try {
            if (context.action === "restart") {
                const result = await controller.restartLevel();

                if (!result.ok) {
                    throw new Error(result.code);
                }

                confirmationContext.current = null;
                setActiveMenu(null);

                // restartLevel returns READY.
                // The parent integration layer handles instructions
                // and the explicit start approval.
                onRestartReady?.(result);

            } else if (context.action === "home") {
                const result = await controller.destroyLevel();

                if (!result.ok) {
                    throw new Error(result.code);
                }

                confirmationContext.current = null;
                setActiveMenu(null);

                // Navigation is owned by the parent application.
                onNavigateHome?.();
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    const handlePauseKey = useEffectEvent((event) => {
        if (
            event.code !== "KeyP" ||
            event.repeat ||
            event.defaultPrevented ||
            event.isComposing ||
            event.ctrlKey ||
            event.altKey ||
            event.metaKey ||
            event.shiftKey ||
            busy ||
            event.target?.isContentEditable ||
            event.target?.closest?.("input, textarea, select, [role='textbox']")
        ) return;

        if (activeMenu && activeMenu !== "pause") return;

        const { state } = controller.getState();

        if (!activeMenu && state === GAME_STATES.RUNNING) {
            event.preventDefault();
            void openPause();
        } else if (
            activeMenu === "pause" &&
            state === GAME_STATES.PAUSED
        ) {
            event.preventDefault();
            void resumeGame();
        }
    });

    useEffect(() => {
        function onKeyDown(event) {
            handlePauseKey(event);
        }

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    const actions = {
        info: openInfo ?? openInstructions,
        pause: openPause,
        resume: resumeGame,
        settings: openSettings,
        exit: requestHomeFromHUD
    };

    return {
        activeMenu,
        busy,
        error,
        actions,

        openPause,
        resumeGame,
        openSettings,
        closeSettings: closeDialog,
        closeInfo: closeDialog,

        requestRestart,
        requestHomeFromPause,
        requestHomeFromHUD,

        cancelConfirmation,
        confirmAction
    };
}
