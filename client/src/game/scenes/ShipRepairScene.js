import { loadDeck, createDeck } from "../levels/shipRepair/shipDeckRuntime.js";
import Phaser from "phaser";
import { loadQuay, createQuayRuntime } from "../levels/shipRepair/shipQuayRuntime.js";
import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { getHudConfig } from "../config/hudConfig.js";
import { subscribeGameSettings } from "../config/gameSettings.js";
import { eventBus } from "../utils/eventBus.js";
import { MetricSystem } from "../systems/MetricSystem.js";
import { createInputSystem } from "../systems/inputSystem.js";
import { loadLevelSounds, playSound, playSea, stopSea } from "../levels/shipRepair/levelSounds.js";
import { createHintQueue } from "../levels/shipRepair/levelHints.js";
import { measureView } from "../levels/shipRepair/screenFit.js";
import { queueShipHoldAssets, readShipHoldAssets } from "../levels/shipRepair/shipHoldAssets.js";
import { createShipHoldRuntime, HOLD_WIDTH, HOLD_HEIGHT } from "../levels/shipRepair/shipHoldRuntime.js";

// One pool of lives for the whole level: what is lost on the quay stays lost on deck.
const LEVEL_LIVES = 3;

/**
 * Level 2: quay, cargo hold and deck. The approved v8 world remains 1080×630
 * logical pixels inside the ONE shared Phaser instance.
 * Deck arrival is an internal phase transition, not a level-completion event.
 */
export class ShipRepairScene extends BaseScene {
    constructor() {
        super("ShipRepairScene");
    }

    preload() {
        this.deckPending = false;
        this.holdLoadError = null;
        const onError = file => {
            this.holdLoadError ??= new Error(`Could not load ${file?.key ?? "ship asset"}`);
        };
        this.load.on("loaderror", onError);
        this.registerCleanup(() => this.load.off("loaderror", onError));
        queueShipHoldAssets(this);
        loadDeck(this);
        loadQuay(this);
        loadLevelSounds(this);
    }

    create() {
        this.quay = null;
        this.boardPending = false;
        this.hold = null;
        this.deck = null;
        this.hullResult = null;
        this.holdMetrics = null;
        this.holdInput = null;
        try {
            if (this.holdLoadError) throw this.holdLoadError;
            const assets = readShipHoldAssets(this);
            this.deckAssets = assets;
            this.cameras.main.setBackgroundColor("#171411");

            const textureKey = `ship-hold-view-${this.attemptId}`;
            const texture = this.textures.createCanvas(textureKey, HOLD_WIDTH, HOLD_HEIGHT);
            if (!texture) throw new Error("Could not allocate ship hold canvas");
            // Uniform scale that covers the screen; the 2.5D world is never stretched.
            const { width, height } = this.scale;
            const display = this.add.image(width / 2, height / 2, textureKey)
                .setScale(Math.max(width / HOLD_WIDTH, height / HOLD_HEIGHT));
            this.display = display;
            this.view = { bottom: 0, side: 0 };
            this.fillWindow();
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
                getView: () => this.view,
                onHint: text => this.setHint(text),
                getEffectVolume: () => this.audioManager?.getCategoryVolume("effect") ?? 0,
                sharedAudioContext: this.audioManager?.soundManager?.context,
                onPlankPlaced: () => {
                    this.playCue("plank");
                    this.publishHoldMetrics();
                },
                onFlooded: () => {
                    this.publishHoldMetrics(true);
                    this.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, { reason: "SHIP_FLOODED" });
                },
                onDeckReached: result => {
                    // Retain the hull score for the same attempt.
                    this.hullResult = {
                        hullQuality: result.hullQuality,
                        waterLevel: result.waterLevel
                    };
                    this.publishHoldMetrics(true);
                    this.deckPending = true;
                }
            });
            this.registerCleanup(() => {
                runtime.destroy();
                this.hold = null;
                this.deckAssets = null;
                this.deck = null;
                this.hullResult = null;
            });

            const keyboard = this.input.keyboard;
            const duckKey = keyboard.addKey("R", false, false);
            const space = keyboard.addKey("SPACE", false, false);
            // Same rule as the arrow keys (inputSystem): a click beside the game must
            // not disable Space and R; only form fields and buttons keep their keys.
            const isGameFocused = () => {
                const target = document.activeElement;
                return !(target?.matches?.("input, textarea, select, button") || target?.isContentEditable);
            };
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
                if (this.quay) this.quay.jump();
                else if (this.deck) this.deck.action();
                else runtime.performAction();
            };
            const preventScroll = event => {
                if (this.isLevelStarted && !this.isOutcomeEmitted && !this.sys.isPaused() &&
                    isGameFocused() && ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
                    event.preventDefault();
                }
            };
            const onRelease = (_key, event) => {
                if (event.timeStamp >= lastSpaceTime && !this.sys.isPaused()) this.deck?.release();
            };
            space.on("up", onRelease);
            space.on("down", onSpace);
            keyboard.on("keydown", preventScroll);
            const onPause = () => {
                input.pause();
                space.reset();
                duckKey.reset();
                this.quay?.pause();
                this.seaSound?.pause();
                this.deck?.cancel();
                runtime.pause();
            };
            const onResume = () => {
                if (!this.isOutcomeEmitted) input.resume();
                runtime.resume();
                this.quay?.resume();
                this.seaSound?.resume();
            };
            this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
            this.events.on(Phaser.Scenes.Events.RESUME, onResume);
            const unsubscribe = subscribeGameSettings(() => runtime.updateAudio());
            this.registerCleanup(() => {
                unsubscribe();
                space.off("up", onRelease);
                space.off("down", onSpace);
                space.reset();
                duckKey.reset();
                this.quay?.destroy();
                this.quay = null;
                keyboard.off("keydown", preventScroll);
                this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
                this.events.off(Phaser.Scenes.Events.RESUME, onResume);
            });

            this.lives = null;
            this.hints = createHintQueue(text => this.showHint(text));
            this.registerCleanup(() => stopSea(this));
            this.setLives(LEVEL_LIVES);

            // The quay is played first; the hold waits, fully built, behind the ship's door.
            this.quay = createQuayRuntime({
                scene: this,
                context: texture.getContext(),
                ...assets,
                input,
                isDuckHeld: () => duckKey.isDown && isGameFocused(),
                onCollect: state => this.publishQuayMetrics(state),
                onBoard: () => { this.boardPending = true; },
                // Out of hearts: the game's failure screen offers a new attempt.
                onFail: () => this.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, { reason: "PLAYER_INJURED" })
            });
            metrics.setMetric("shipReady", false); // sails and departure still pending
            metrics.setMetric("waterLevel", 0);
            metrics.setMetric("repairProgress", 0);
            metrics.setMetric("shipIntegrity", 0);
            this.publishQuayMetrics(this.quay.snapshot());
            texture.refresh();
            this.markReady();
        } catch (error) {
            this.emitGameEvent(GAME_EVENTS.LEVEL_LOAD_FAILED, {
                code: "SHIP_HOLD_LOAD_FAILED",
                message: error instanceof Error ? error.message : "Ship hold failed to initialize"
            });
        }
    }

    /** This level only: cover the window instead of letterboxing, restored on exit. */
    fillWindow() {
        const apply = mode => {
            this.scale.scaleMode = mode;
            this.scale.displaySize.setAspectMode(mode);
            this.scale.refresh();
        };
        apply(Phaser.Scale.ENVELOP);
        this.registerCleanup(() => apply(Phaser.Scale.FIT));
    }

    /** Runtimes report what to press; the queue picks what the HUD really shows. */
    setHint(text) {
        if (this.isLevelStarted) this.hints?.offer(text);
    }

    showHint(text) {
        this.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, {
            interactionId: "level2-hint",
            available: Boolean(text),
            prompt: text || null
        });
    }

    playCue(name) {
        playSound(this, name);
    }

    onLevelStart() {
        this.holdInput.start();
        playSea(this);
        this.quay.start();
    }

    /** She stepped through the door: the same frame continues inside the hold. */
    boardShip() {
        this.boardPending = false;
        stopSea(this);
        this.quay.destroy();
        this.quay = null;
        this.hold.start();
        this.hold.update(0);
        this.publishHoldMetrics(true);
    }

    /** Shown in the HUD as hearts; publishes only when the number changes. */
    setLives(lives) {
        if (lives === this.lives) return;
        this.lives = lives;
        this.holdMetrics?.setMetric("lives", "♥".repeat(lives) + "♡".repeat(LEVEL_LIVES - lives));
    }

    publishQuayMetrics(state) {
        const metrics = this.holdMetrics;
        if (!metrics) return;
        metrics.setMetric("hasHammer", state.hammer);
        metrics.setMetric("planks", state.planks);
        metrics.setObjective(state.hammer && state.planks >= 6
            ? "Cross the gangway into the ship."
            : `Collect the hammer and planks (${state.planks}/6).`);
    }

    update(_time, delta) {
        if (!this.isLevelStarted || this.isOutcomeEmitted || !this.hold) return;
        this.view = measureView(this, this.display);
        this.hints.update(delta);
        if (this.quay) {
            this.quay.update(delta);
            this.setLives(this.quay.snapshot().hearts);
            if (this.boardPending) this.boardShip();
            this.holdTexture?.refresh();
            return;
        }
        if (this.deckPending) {
            this.deckPending = false;
            this.hold.pause();
            this.deck = createDeck(this, this.deckAssets, this.hullResult);
            playSea(this);
        }
        if (this.deck) {
            this.deck.update(delta);
            this.holdTexture?.refresh();
            return;
        }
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
        // Hull leaks are the first half of all repairs; the sails on deck are the second.
        metrics.setMetric("repairProgress", Math.round(state.sealed / state.totalLeaks * 50));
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
