export function createHUDActions({
    controller,
    openInfo,
    openSettings,
    openExitConfirmation
}) {
    return {
        pause: () => controller.pauseLevel(),
        resume: () => controller.resumeLevel(),
        info: openInfo,
        settings: openSettings,
        exit: openExitConfirmation
    };
}