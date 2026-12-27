import { BaseScene } from "./BaseScene.js";
import { loadPlayerAssets } from "../utils/playerAssets.js";
import { createPlayerRuntime } from "../systems/playerRuntime.js";
import { createForestObstacles } from "./forestCollision.js";
import { createForestDebug } from "./forestDebug.js";
import { createForestInteractions } from "./forestInteractions.js";
import { CAVE_ACTIONS } from "../config/caveEvents.js";
import { GAME_EVENTS } from "../config/gameEvents.js";

import {
    createCompassPublisher,
    DIRECTION_HEADINGS
} from "../systems/compassSystem.js";

import {
    CAVE_MAP,
    loadForestAssets,
    createForestArt,
    createForestOcclusion
} from "./forestEnvironment.js";

export class CaveScene extends BaseScene {
    constructor() {
        super("CaveScene");
        this.playerRuntime = null;
        this.forestInteractions = null;
        this.forestOcclusion = null;
    }

    preload() {
        loadPlayerAssets(this);
        loadForestAssets(this);
    }
    create() {
        this.publishCompassHeading = createCompassPublisher(this);

        this.physics.world.setBounds(
            0, 0, CAVE_MAP.width, CAVE_MAP.height
        );

        const decorSprites = createForestArt(this);
        const obstacles = createForestObstacles(this);

        this.registerCleanup(() => {
            if (obstacles.scene) {
                obstacles.destroy(true, true);
            }
        });

        const { x, y } = CAVE_MAP.anchors.start;

        this.playerRuntime = createPlayerRuntime({
            scene: this,
            x,
            y,
            scale: 0.5,
            movementConfig: {
                walkSpeed: 180,
                runSpeed: 300,
                allowRunning: true
            }
        });

        this.playerRuntime.registerObstacle(obstacles);

        this.forestOcclusion = createForestOcclusion(
            this,
            this.playerRuntime.player,
            decorSprites
        );

        this.forestInteractions = createForestInteractions(
            this,
            CAVE_MAP,
            this.playerRuntime,
            decorSprites,
            () => this.handleGateOpened()
        );
        this.registerCleanup(() => {
            this.forestOcclusion?.destroy();
            this.forestOcclusion = null;

            this.playerRuntime?.destroy();
            this.playerRuntime = null;
            this.forestInteractions = null;
        });

        this.cameras.main.setBounds(
            0, 0, CAVE_MAP.width, CAVE_MAP.height
        );

        //control the camera zoom level here if desired
        this.cameras.main.setZoom(0.8);

        this.cameras.main.startFollow(
            this.playerRuntime.player,
            true,
            0.15,
            0.15
        );

        if (
            import.meta.env.DEV &&
            window.location.pathname.endsWith("/cave-sandbox.html")
        ) {
            createForestDebug(
                this,
                CAVE_MAP,
                this.playerRuntime.player,
                obstacles
            );
        }

        this.markReady();
    }

    handleGateOpened() {
        this.emitGameEvent(
            GAME_EVENTS.LEVEL_COMPLETED,
            {
                result: {
                    metrics: {
                        objectiveCompleted: true
                    }
                }
            }
        );
    }

    handleLevelAction(action, data) {
        if (action === CAVE_ACTIONS.SELECT_ITEM) {
            return this.forestInteractions?.selectItem(data.item) ?? false;
        }

        return false;
    }

    onLevelStart() {
        this.playerRuntime.start();
        this.forestInteractions.start();
        this.emitGameEvent(GAME_EVENTS.OBJECTIVE_CHANGED, {
            text: "Explore the mountain and recover the memories of your journey."
        });
    }

    update(time, delta) {
        this.playerRuntime?.update(delta);
        this.forestOcclusion?.update(delta);
        this.forestInteractions?.update(delta);
        const animationKey =
            this.playerRuntime?.player?.anims?.currentAnim?.key;

        const direction = animationKey?.split("-").at(-1);

        this.publishCompassHeading?.(
            DIRECTION_HEADINGS[direction]
        );
    }
}