import { useHUD } from "../../hooks/useHUD.js";
import { GAME_STATES } from "../../game/config/gameStates.js";
import { MetricDisplay } from "./MetricDisplay.jsx";
import { HUDControls } from "./HUDControls.jsx";
import {
    NO_TOWN_GUIDANCE_OBJECTIVE,
    MAP_COLLECTION_OBJECTIVE
} from "../../game/config/townGuidancePresentation.js";
import "./HUD.css";

/**
 * Display labels used by the HUD.
 * These labels do not control scene selection.
 */
const STAGE_LABELS = Object.freeze({
    1: "Pursuit",
    2: "Ship Repair",
    3: "Sailing",
    4: "Map Retrieval",
    5: "Treasure & Riddles"
});

/**
 * Reusable HUD panel with a parchment heading
 * and a shared content area.
 */
function HUDPanel({
    title,
    children,
    className = ""
}) {
    return (
        <section
            className={`hud-group ${className}`}
        >
            <h2 className="hud-ribbon">
                {title}
            </h2>

            <div className="hud-well">
                {children}
            </div>
        </section>
    );
}

/**
 * Shared HUD for all game levels.
 *
 * The parent owns the store connection and
 * application action handlers.
 */
export function HUD({
    store,
    actions,
    controlsDisabled = false,
    showInteractionPrompt = false
}) {
    const {
        levelId,
        phase,
        definitions,
        metrics,
        objective,
        faults,
        interactions,
        configurationError
    } = useHUD(store);

    const interaction = interactions[0];

    const stageLabel = STAGE_LABELS[levelId];

    const stageTitle = stageLabel
        ? `Stage ${levelId} — ${stageLabel}`
        : "Metrics";

    const metricColumns = Math.max(
        1,
        Math.min(3, definitions.length)
    );

    const isDense = definitions.length > 3;
    const chaseDirectionUnavailable =
        levelId === 1 &&
        objective === NO_TOWN_GUIDANCE_OBJECTIVE;
    return (
        <div className="hud-wrap" dir="ltr">
            <section
                className="game-hud"
                aria-label="Game HUD"
            >
                {/* Shared game controls */}
                <div className="hud-group hud-controls-group">
                    <HUDControls
                        actions={actions}
                        phase={phase}
                        disabled={controlsDisabled}
                    />
                </div>

                {/* Current mission objective */}
                <HUDPanel
                    title="Objective"
                    className="hud-objective"
                >
                    <p
                        className="hud-objective__text"
                        aria-live="polite"
                    >
                        {objective || "—"}
                    </p>
                </HUDPanel>

                {/* Configuration-driven level metrics */}
                <HUDPanel
                    title={stageTitle}
                    className="hud-metrics-panel"
                >
                    {configurationError ? (
                        <p
                            className="hud-configuration-error"
                            role="status"
                        >
                            HUD configuration unavailable.
                        </p>
                    ) : levelId === null ? (
                        <p className="hud-placeholder">
                            No active level
                        </p>
                    ) : (
                        <div
                            className={
                                `hud-metrics${isDense
                                    ? " hud-metrics--dense"
                                    : ""
                                }`
                            }
                            style={{
                                "--cols": metricColumns
                            }}
                        >
                            {definitions.map(definition => (
                                <MetricDisplay
                                    key={definition.metricId}
                                    definition={definition}
                                    value={
                                        chaseDirectionUnavailable &&
                                            definition.metricId === "chaseDirection"
                                            ? undefined
                                            : Object.hasOwn(
                                                metrics,
                                                definition.metricId
                                            )
                                                ? metrics[definition.metricId]
                                                : undefined
                                    }
                                    showChaseArrow={
                                        levelId === 1 &&
                                        definition.metricId === "chaseDirection"
                                    }
                                    chaseTarget={
                                        objective === MAP_COLLECTION_OBJECTIVE
                                            ? "map"
                                            : "pirates"
                                    }
                                />
                            ))}
                        </div>
                    )}
                </HUDPanel>

                {/* Active game alerts */}
                <HUDPanel
                    className="hud-alerts"
                    title={
                        <>
                            <span
                                className="hud-alert-icon hud-alert-icon--bell"
                                aria-hidden="true"
                            />
                            <span>Alerts</span>
                        </>
                    }
                >
                    <ul
                        className="hud-warnings"
                        aria-live="polite"
                    >
                        {faults.length > 0 ? (
                            faults.map(fault => (
                                <li
                                    key={fault.faultId}
                                    className="hud-warning"
                                >
                                    <span
                                        className="hud-alert-icon hud-alert-icon--warning"
                                        aria-hidden="true"
                                    />

                                    <span>
                                        {fault.message}
                                    </span>
                                </li>
                            ))
                        ) : (
                            <li className="hud-alert-clear">
                                {levelId === null ||
                                    configurationError ? (
                                    <span>—</span>
                                ) : (
                                    <>
                                        <span
                                            className="hud-alert-icon hud-alert-icon--ok"
                                            aria-hidden="true"
                                        />

                                        <span>
                                            No active alerts
                                        </span>
                                    </>
                                )}
                            </li>
                        )}
                    </ul>
                </HUDPanel>
            </section>

            {/* Optional interaction prompt */}
            {showInteractionPrompt &&
                phase === GAME_STATES.RUNNING &&
                interaction && (
                    <div
                        className="hud-interaction"
                        role="status"
                    >
                        {interaction.prompt}
                    </div>
                )}
        </div>
    );
}
