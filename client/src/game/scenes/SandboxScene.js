import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

/**
 * Development-only scene for testing shared game systems.
 */
export class SandboxScene extends BaseScene {
    constructor() {
        super("SandboxScene");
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
            "Press E to test keyboard input",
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
    }

    /**
     * Start sandbox activity after explicit approval.
     */
    startSandboxActivity() {
        if (this.activityStarted) {
            return;
        }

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

        this.registerCleanup(() => {
            timer.remove();
        });

        this.registerCleanup(() => {
            keyboard.off("keydown-E", handleKeyDown);
        });

        this.registerCleanup(() => {
            this.activityStarted = false;
        });
    }
}