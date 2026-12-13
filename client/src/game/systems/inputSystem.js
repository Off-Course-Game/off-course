
export function createInputSystem({ scene }) {

    const interactKey = scene.input.keyboard.addKey(
        "E", false, false
    );

    const runKey = scene.input.keyboard.addKey(
        "SHIFT", false, false
    );

    const interactCallbacks = new Set();

    let active = false;

    function focusGameCanvas() {
        const canvas = scene.game?.canvas;

        if (!canvas) return;

        canvas.setAttribute("tabindex", "0");
        canvas.focus({ preventScroll: true });
    }

    function handleInteract(key, event) {
        if (!active || event.repeat) return;

        const target = event.target;

        if (
            target?.matches?.("input, textarea, select, button") ||
            target?.isContentEditable
        ) {
            return;
        }

        for (const callback of interactCallbacks) {
            callback();
        }
    }
    function isRunPressed() {
        const target = document.activeElement;

        if (
            !active ||
            target?.matches?.("input, textarea, select, button") ||
            target?.isContentEditable
        ) {
            return false;
        }

        return runKey.isDown;
    }
    interactKey.on("down", handleInteract);
    const movementKeys = scene.input.keyboard.addKeys({
        up: "UP",
        down: "DOWN",
        left: "LEFT",
        right: "RIGHT"
    }, false);
    function getMovementInput() {
        const target = document.activeElement;

        if (
            !active ||
            target?.matches?.("input, textarea, select, button") ||
            target?.isContentEditable
        ) {
            return { x: 0, y: 0 };
        }

        return {
            x: Number(movementKeys.right.isDown) -
                Number(movementKeys.left.isDown),

            y: Number(movementKeys.down.isDown) -
                Number(movementKeys.up.isDown)
        };
    }
    function onInteractPressed(callback) {
        interactCallbacks.add(callback);

        return () => {
            interactCallbacks.delete(callback);
        };
    }

    function start() {
        active = true;
        focusGameCanvas();
    }

    function pause() {
        active = false;

        interactKey.reset();

        for (const key of Object.values(movementKeys)) {
            key.reset();
        }
        runKey.reset();
    }

    function resume() {
        active = true;
        focusGameCanvas();

    }

    function destroy() {
        active = false;

        interactKey.off("down", handleInteract);
        interactCallbacks.clear();
    }

    function reset() {
        focusGameCanvas();
        pause();
    }
    return {
        getMovementInput,
        isRunPressed,
        onInteractPressed,
        start,
        pause,
        resume,
        reset,
        destroy
    };
}
