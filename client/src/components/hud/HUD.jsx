
import { useHUD } from "../../hooks/useHUD.js";
import { MetricDisplay } from "./MetricDisplay.jsx";
import { HUDControls } from "./HUDControls.jsx";

import "./HUD.css";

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

    return (
        <section
            className="game-hud"
            aria-label="Game HUD"
        >
            <HUDControls
                actions={actions}
                phase={phase}
                disabled={controlsDisabled}
            />

            <div className="hud-content">
                <div className="hud-objective">
                    <span className="hud-objective__label">
                        Current Objective
                    </span>

                    <span
                        className="hud-objective__text"
                        aria-live="polite"
                    >
                        {objective || "—"}
                    </span>
                </div>

                {configurationError ? (
                    <p
                        className="hud-configuration-error"
                        role="status"
                    >
                        HUD configuration unavailable.
                    </p>
                ) : (
                    <div className="hud-metrics">
                        {definitions.map(definition => (
                            <MetricDisplay
                                key={definition.metricId}
                                definition={definition}
                                value={
                                    Object.hasOwn(
                                        metrics,
                                        definition.metricId
                                    )
                                        ? metrics[
                                            definition.metricId
                                        ]
                                        : undefined
                                }
                            />
                        ))}
                    </div>
                )}

                {levelId === null && (
                    <p className="hud-placeholder">
                        No active level
                    </p>
                )}

                <div
                    className="hud-warnings"
                    aria-live="polite"
                >
                    {faults.map(fault => (
                        <div
                            key={fault.faultId}
                            className="hud-warning"
                        >
                            <span aria-hidden="true">
                                ⚠
                            </span>

                            <span>
                                {fault.message}
                            </span>
                        </div>
                    ))}
                </div>

                {showInteractionPrompt &&
                    phase === "RUNNING" &&
                    interaction && (
                        <div
                            className="hud-interaction"
                            role="status"
                        >
                            {interaction.prompt}
                        </div>
                    )}
            </div>
        </section>
    );
}
