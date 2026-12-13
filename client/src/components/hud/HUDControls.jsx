
const CONTROLS = [
    {
        id: "info",
        label: "Info",
        symbol: "i"
    },
    {
        id: "settings",
        label: "Settings",
        symbol: "⚙"
    },
    {
        id: "pause",
        label: "Pause",
        symbol: "Ⅱ"
    },
    {
        id: "exit",
        label: "Exit",
        symbol: "↪"
    }
];

/**
 * Shared HUD controls.
 *
 * Application actions are supplied by the parent
 * integration layer.
 */
export function HUDControls({
    actions = {},
    phase,
    disabled = false
}) {
    const isAvailablePhase =
        phase === "READY" ||
        phase === "RUNNING" ||
        phase === "PAUSED";

    return (
        <div
            className="hud-controls"
            role="group"
            aria-label="Game controls"
        >
            {CONTROLS.map(control => {
                const action = actions[control.id];

                const isDisabled =
                    disabled ||
                    !isAvailablePhase ||
                    typeof action !== "function" ||
                    (
                        control.id === "pause" &&
                        phase !== "RUNNING"
                    );

                return (
                    <button
                        key={control.id}
                        type="button"
                        className="hud-control"
                        onClick={
                            typeof action === "function"
                                ? () => action()
                                : undefined
                        }
                        disabled={isDisabled}
                        aria-label={control.label}
                        title={control.label}
                    >
                        <span
                            className="hud-control__icon"
                            aria-hidden="true"
                        >
                            {control.symbol}
                        </span>

                        <span className="hud-control__label">
                            {control.label}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
