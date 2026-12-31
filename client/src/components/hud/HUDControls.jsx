import { GAME_STATES } from "../../game/config/gameStates.js";

const HUD_ASSET_PATH =
    `${import.meta.env.BASE_URL}assets/ui/hud/`;

const CONTROLS = Object.freeze([
    {
        id: "info",
        label: "Info",
        image: "hud-button-info.png"
    },
    {
        id: "settings",
        label: "Settings",
        image: "hud-button-settings.png"
    },
    {
        id: "pause",
        label: "Pause",
        image: "hud-button-pause.png"
    },
    {
        id: "exit",
        label: "Exit",
        image: "hud-button-exit.png"
    }
]);

const RESUME_CONTROL = Object.freeze({
    id: "resume",
    label: "Resume",
    image: "hud-button-resume.png"
});

/**
 * Reusable graphical HUD button.
 *
 * Responsible for presentation and accessibility only.
 * Application behavior is supplied through onClick.
 */
function HUDControlButton({
    label,
    image,
    onClick,
    disabled = false
}) {
    return (
        <button
            type="button"
            className="hud-control"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
            title={label}
        >
            <img
                className="hud-control__icon"
                src={`${HUD_ASSET_PATH}${image}`}
                alt=""
                aria-hidden="true"
                draggable={false}
            />

            <span className="hud-control__label">
                {label}
            </span>
        </button>
    );
}

/**
 * Shared HUD controls for all game levels.
 *
 * The parent integration layer owns the application
 * actions and game lifecycle.
 */
export function HUDControls({
    actions = {},
    phase,
    disabled = false
}) {
    const isAvailablePhase =
        phase === GAME_STATES.READY ||
        phase === GAME_STATES.RUNNING ||
        phase === GAME_STATES.PAUSED;

    const isPaused = phase === GAME_STATES.PAUSED;

    return (
        <div
            className="hud-controls"
            role="group"
            aria-label="Game controls"
        >
            {CONTROLS.map(control => {
                const activeControl =
                    control.id === "pause" && isPaused
                        ? RESUME_CONTROL
                        : control;

                const action =
                    actions[activeControl.id];

                const isDisabled =
                    disabled ||
                    !isAvailablePhase ||
                    typeof action !== "function" ||
                    (
                        activeControl.id === "pause" &&
                        phase !== GAME_STATES.RUNNING
                    ) ||
                    (
                        activeControl.id === "resume" &&
                        phase !== GAME_STATES.PAUSED
                    );

                return (
                    <HUDControlButton
                        key={control.id}
                        label={activeControl.label}
                        image={activeControl.image}
                        onClick={
                            typeof action === "function"
                                ? () => action()
                                : undefined
                        }
                        disabled={isDisabled}
                    />
                );
            })}
        </div>
    );
}
