
import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

/**
 * Development-only scene for testing shared game systems.
 */
export class SandboxScene extends BaseScene {
    constructor(sceneKey = "SandboxScene") {
        super(sceneKey);

        this.activityStarted = false;
    }

    create() {
        this.elapsedSeconds = 0;
        this.keyPresses = 0;

        this.add.text(20, 20, "OFF COURSE - Sandbox", {
            fontSize: "24px",
            color: "#ffffff"
        });

        this.timerText = this.add.text(
            20,
            70,
            "Elapsed time: 0 seconds",
            {
                fontSize: "18px",
                color: "#ffffff"
            }
        );

        this.inputText = this.add.text(
            20,
            100,
            "Key presses: 0",
            {
                fontSize: "18px",
                color: "#ffffff"
            }
        );

        this.add.rectangle(
            480,
            270,
            80,
            80,
            0x4ade80
        );

        this.add.text(
            20,
            490,
            "E: Input | C: Complete | F: Fail",
            {
                fontSize: "18px",
                color: "#ffffff"
            }
        );

        this.emitGameEvent(
            GAME_EVENTS.OBJECTIVE_CHANGED,
            {
                text: "Test shared game systems"
            }
        );

        this.markReady();
    }

    /**
     * Start sandbox activity after explicit approval.
     */
    onLevelStart() {
        this.activityStarted = true;

        const timer = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                this.elapsedSeconds++;

                this.timerText.setText(
                    `Elapsed time: ${this.elapsedSeconds} seconds`
                );
            }
        });

        this.registerCleanup(() => {
            timer.remove();
        });

        const keyboard = this.input.keyboard;

        const handleKeyDown = (event) => {
            if (event.repeat) {
                return;
            }

            this.keyPresses++;

            this.inputText.setText(
                `Key presses: ${this.keyPresses}`
            );
        };

        keyboard.on("keydown-E", handleKeyDown);
        const handleComplete = (event) => {
            if (event.repeat) {
                return;
            }

            this.emitGameEvent(
                GAME_EVENTS.LEVEL_COMPLETED,
                {
                    result: {
                        metrics: {}
                    }
                }
            );
        };

        const handleFail = (event) => {
            if (event.repeat) {
                return;
            }

            this.emitGameEvent(
                GAME_EVENTS.LEVEL_FAILED,
                {
                    reason: "UNKNOWN"
                }
            );
        };

        keyboard.on("keydown-C", handleComplete);
        keyboard.on("keydown-F", handleFail);

        this.registerCleanup(() => {
            keyboard.off("keydown-C", handleComplete);
            keyboard.off("keydown-F", handleFail);
        });
        this.registerCleanup(() => {
            keyboard.off("keydown-E", handleKeyDown);
        });

        this.registerCleanup(() => {
            this.activityStarted = false;
        });
    }

    /**
     * Backward-compatible method for the development sandbox.
     */
    startSandboxActivity() {
        return this.startLevel();
    }
}
