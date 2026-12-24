import Phaser from "phaser";
import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { getHudConfig } from "../config/hudConfig.js";
import { subscribeGameSettings } from "../config/gameSettings.js";
import { eventBus } from "../utils/eventBus.js";
import { MetricSystem } from "../systems/MetricSystem.js";
import { createInputSystem } from "../systems/inputSystem.js";
import { queueShipHoldAssets, readShipHoldAssets } from "../levels/shipRepair/shipHoldAssets.js";
import { createShipHoldRuntime, HOLD_WIDTH, HOLD_HEIGHT } from "../levels/shipRepair/shipHoldRuntime.js";

/**
 * Level 2, milestone 1: cargo hold. The approved v8 world remains 1080×630
 * logical pixels inside the ONE shared Phaser instance.
 * Deck arrival is an internal phase transition, not a level-completion event.
 */
export class ShipRepairScene extends BaseScene {
    constructor() {
        super("ShipRepairScene");
    }

    preload() {
        this.holdLoadError = null;
        const onError = file => {
            this.holdLoadError ??= new Error(`Could not load ${file?.key ?? "ship asset"}`);
        };
        this.load.on("loaderror", onError);
        this.registerCleanup(() => this.load.off("loaderror", onError));
        queueShipHoldAssets(this);
    }

    create() {
        this.hold = null;
        this.hullResult = null;
        this.holdMetrics = null;
        this.holdInput = null;
        try {
            if (this.holdLoadError) throw this.holdLoadError;
            const assets = readShipHoldAssets(this);
            this.cameras.main.setBackgroundColor("#171411");

            const textureKey = `ship-hold-view-${this.attemptId}`;
            const texture = this.textures.createCanvas(textureKey, HOLD_WIDTH, HOLD_HEIGHT);
            if (!texture) throw new Error("Could not allocate ship hold canvas");
            // Use a uniform scale; never stretch the 2.5D world or alter project-wide config.
            const { width, height } = this.scale;
            const display = this.add.image(width / 2, height / 2, textureKey)
                .setScale(Math.min(width / HOLD_WIDTH, height / HOLD_HEIGHT));
            this.holdTexture = texture;
            this.registerCleanup(() => {
                if (display.scene) display.destroy();
                if (this.textures.exists(textureKey)) this.textures.remove(textureKey);
                this.holdTexture = null;
            });

            const input = this.holdInput = createInputSystem({ scene: this });
            this.registerCleanup(() => {
                input.pause();
                input.destroy();
                this.holdInput = null;
            });

            const metrics = this.holdMetrics = new MetricSystem({
                levelId: this.levelId, attemptId: this.attemptId,
                definitions: getHudConfig(2), eventBus, gameEvents: GAME_EVENTS
            });
            this.registerCleanup(() => {
                metrics.destroy();
                this.holdMetrics = null;
            });

            const runtime = this.hold = createShipHoldRuntime({
                context: texture.getContext(),
                ...assets,
                input,
                getEffectVolume: () => this.audioManager?.getCategoryVolume("effect") ?? 0,
                sharedAudioContext: this.audioManager?.soundManager?.context,
                onFaultResolved: id => this.emitGameEvent(GAME_EVENTS.FAULT_RESOLVED, {
                    faultId: `hull-breach-${id}`
                }),
                onPlankPlaced: () => this.publishHoldMetrics(),
                onFlooded: () => {
                    this.publishHoldMetrics(true);
                    this.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, { reason: "SHIP_FLOODED" });
                },
                onDeckReached: result => {
                    // Future sails phase consumes this same-attempt payload.
                    this.hullResult = {
                        hullQuality: result.hullQuality,
                        waterLevel: result.waterLevel
                    };
                    this.publishHoldMetrics(true);
                    input.pause();
                    // Do not emit LEVEL_COMPLETED or SHIP_READY=true here.
                }
            });
            this.registerCleanup(() => {
                runtime.destroy();
                this.hold = null;
                this.hullResult = null;
            });

            const keyboard = this.input.keyboard;
            const space = keyboard.addKey("SPACE", false, false);
            const isGameFocused = () => document.activeElement === this.game.canvas;
            let lastSpaceTime = performance.now();
            const onSpace = (_key, event) => {
                // Some keyboard queues can deliver the same DOM event again on
                // a slow frame. An actual physical press must be consumed once.
                if (event.code !== "Space" || event.repeat ||
                    event.timeStamp <= lastSpaceTime) return;
                lastSpaceTime = event.timeStamp;
                if (!this.isLevelStarted || this.isOutcomeEmitted ||
                    this.sys.isPaused() || !isGameFocused()) return;
                event.preventDefault();
                runtime.performAction();
            };
            const preventScroll = event => {
                if (this.isLevelStarted && !this.isOutcomeEmitted && !this.sys.isPaused() &&
                    isGameFocused() && ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
                    event.preventDefault();
                }
            };
            space.on("down", onSpace);
            keyboard.on("keydown", preventScroll);
            const onPause = () => {
                input.pause();
                space.reset();
                runtime.pause();
            };
            const onResume = () => {
                if (!this.hullResult && !this.isOutcomeEmitted) input.resume();
                runtime.resume();
            };
            this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
            this.events.on(Phaser.Scenes.Events.RESUME, onResume);
            const unsubscribe = subscribeGameSettings(() => runtime.updateAudio());
            this.registerCleanup(() => {
                unsubscribe();
                space.off("down", onSpace);
                space.reset();
                keyboard.off("keydown", preventScroll);
                this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
                this.events.off(Phaser.Scenes.Events.RESUME, onResume);
            });

            metrics.setMetric("hasHammer", true); // temporary dock-phase starting inventory
            metrics.setMetric("shipReady", false); // sails and departure still pending
            this.publishHoldMetrics(true);
            for (const id of runtime.faultIds()) {
                this.emitGameEvent(GAME_EVENTS.FAULT_CREATED, {
                    faultId: `hull-breach-${id}`, faultType: "HOLE", message: "Hull breach"
                });
            }
            texture.refresh();
            this.markReady();
        } catch (error) {
            this.emitGameEvent(GAME_EVENTS.LEVEL_LOAD_FAILED, {
                code: "SHIP_HOLD_LOAD_FAILED",
                message: error instanceof Error ? error.message : "Ship hold failed to initialize"
            });
        }
    }

    onLevelStart() {
        this.holdInput.start();
        this.hold.start();
    }

    update(_time, delta) {
        if (!this.isLevelStarted || this.isOutcomeEmitted || !this.hold || this.hullResult) return;
        this.hold.update(delta);
        this.publishHoldMetrics();
        this.holdTexture?.refresh();
    }

    publishHoldMetrics(final = false) {
        if (!this.hold || !this.holdMetrics) return;
        const state = this.hold.snapshot();
        const metrics = this.holdMetrics;
        if (final) metrics.setMetric("waterLevel", state.waterLevel);
        else metrics.setContinuousMetric("waterLevel", state.waterLevel, state.gameTimeMs);
        metrics.setMetric("planks", state.planks);
        metrics.setMetric("repairProgress", state.sealed / state.totalLeaks * 100);
        // Provisional contribution from the hull, worth 50% of final ship quality.
        // Sails supply the other 50% later. Never persist a partial result.
        metrics.setMetric("shipIntegrity", state.hullQuality / 2);
        if (state.reachedDeck) {
            metrics.setObjective(`Hull repaired (${Math.round(state.hullQuality)}%). Deck reached.`);
        } else if (state.sealed === state.totalLeaks) {
            metrics.setObjective("All leaks sealed. Follow the arrow to the deck ladder.");
        } else {
            metrics.setObjective(`Seal the leaks (${state.sealed}/${state.totalLeaks}) · Straight nails: ${state.straightNails}/${state.totalNails}`);
        }
    }
}
