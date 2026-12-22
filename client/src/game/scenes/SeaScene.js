
import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { getHudConfig } from "../config/hudConfig.js";
import { MetricSystem } from "../systems/MetricSystem.js";
import { eventBus } from "../utils/eventBus.js";

export class SeaScene extends BaseScene {
    constructor() {
        super("SeaScene");
    }

    create() {
        this.registerCleanup(() => {
            this.metricSystem?.destroy();
            this.metricSystem = null;
            this.shipIntegrity = null;
            this.statusText = null;
        });

        try {
            // GameController validates the initial ship state.
            this.shipIntegrity =
                this.initialData.shipState.shipIntegrity;

            this.metricSystem = new MetricSystem({
                levelId: this.levelId,
                attemptId: this.attemptId,
                definitions: getHudConfig(this.levelId),
                eventBus,
                gameEvents: GAME_EVENTS
            });

            // Temporary diagnostics until the sea environment is loaded.
            this.add.text(24, 24, "Level 3 - Into the Unknown", {
                fontSize: "24px",
                color: "#ffffff"
            });

            this.add.text(
                24,
                64,
                `Ship integrity: ${this.shipIntegrity}%`,
                {
                    fontSize: "18px",
                    color: "#ffffff"
                }
            );

            this.statusText = this.add.text(
                24,
                100,
                "Waiting to start",
                {
                    fontSize: "18px",
                    color: "#ffffff"
                }
            );

            if (
                !this.metricSystem.setMetric(
                    "shipIntegrity",
                    this.shipIntegrity
                )
            ) {
                throw new Error(
                    "Unable to publish initial ship integrity"
                );
            }

            this.metricSystem.setObjective(
                "Reach the island harbor"
            );

            this.markReady();

        } catch (error) {
            console.error(
                "SeaScene initialization failed:",
                error
            );

            this.emitGameEvent(
                GAME_EVENTS.LEVEL_LOAD_FAILED,
                {
                    code: "LEVEL_LOAD_FAILED",
                    message: "Unable to initialize SeaScene."
                }
            );
        }
    }

    onLevelStart() {
        this.statusText.setText("Gameplay started");
    }
}
