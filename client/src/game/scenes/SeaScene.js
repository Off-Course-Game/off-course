import Phaser from "phaser";
import { BaseScene } from "./BaseScene.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { getHudConfig } from "../config/hudConfig.js";
import { SEA } from "../config/seaConfig.js";
import { MetricSystem } from "../systems/MetricSystem.js";
import { eventBus } from "../utils/eventBus.js";
import { createInputSystem } from "../systems/inputSystem.js";
import { createCollisionSystem } from "../systems/collisionSystem.js";
import { createDepthSystem } from "../systems/depthSystem.js";
import { createInteractionSystem } from "../systems/interactionSystem.js";
import { createSeaShip, loadSeaShipAssets } from "../entities/SeaShip.js";
import { bearing, createShipState, damageShip, dockingStatus, stepSteering, stepSurvival } from "../systems/sea/seaRules.js";
import { createSeaWorld, loadSeaWorld, parseSeaMap } from "../systems/sea/seaWorld.js";
import { createSeaCombat } from "../systems/sea/seaCombat.js";
import { seaVortexTextureKeys } from "../systems/sea/seaVortex.js";
import { harborChallengeEnabled } from "../systems/sea/seaHarborChallenge.js";
import { playAnchorDrop } from "../systems/sea/seaHarbor.js";

const OBJECTIVES = ["Navigate the rocks", "Avoid passing ships", "Escape whirlpools — hold R to bail", "Evade or defeat the pirate", "Align in the berth and press E"];
export class SeaScene extends BaseScene {
    constructor() { super("SeaScene"); }
    preload() { loadSeaWorld(this); loadSeaShipAssets(this, "player"); loadSeaShipAssets(this, "enemy"); }
    create() {
        this.activeRun = false; this.finished = false; this.lastPanelAt = -Infinity; this.lastWarning = null; this.currentRegion = -1; this.currentObjective = null;
        try {
            this.state = createShipState(this.initialData.shipState.shipIntegrity);
            this.map = parseSeaMap(this.cache.tilemap.get(SEA.mapKey)?.data);
            const required = ["sea-terrain-v3", ...seaVortexTextureKeys, ...Array.from({ length: 10 }, (_, i) => `sea-rock-${i + 1}`), ...Array.from({ length: 4 }, (_, i) => `sea-shrub-${i + 1}`), ...["player", "enemy"].flatMap(kind => Array.from({ length: 8 }, (_, i) => `sea-${kind}-${String(i + 1).padStart(2, "0")}`))];
            if (required.some(key => !this.textures.exists(key))) throw new Error("Missing required sea assets");
            this.physics.world.setBounds(0, 0, this.map.width, this.map.height);
            this.depth = createDepthSystem(); this.registerCleanup(() => this.depth.destroy());
            this.ship = createSeaShip(this, this.map.start.x, this.map.start.y, "player", this.depth);
            this.registerCleanup(() => this.ship.destroy());
            this.inputSystem = createInputSystem({ scene: this });
            this.registerCleanup(() => { this.inputSystem.pause(); this.inputSystem.destroy(); });
            this.collision = createCollisionSystem({ scene: this, player: this.ship.bodyObject });
            this.registerCleanup(() => this.collision.destroy());
            this.requireVictory = harborChallengeEnabled(import.meta.env?.DEV, window.location.pathname);
            this.world = createSeaWorld(this, this.map, this.collision, this.depth, { harborChallenge: this.requireVictory });
            this.registerCleanup(() => this.world.destroy());
            const definitions = getHudConfig(this.levelId);
            this.extraMetrics = new Set(definitions.map(d => d.metricId));
            this.metricSystem = new MetricSystem({ levelId: this.levelId, attemptId: this.attemptId, definitions, eventBus, gameEvents: GAME_EVENTS });
            this.registerCleanup(() => this.metricSystem.destroy());
            const camera = this.cameras.main;
            camera.setBounds(0, 0, this.map.width, this.map.height);
            camera.centerOn(this.map.start.x, this.map.start.y);
            camera.startFollow(this.ship.bodyObject, true, .14, .14);
            camera.setFollowOffset(0, 90);
            this.registerCleanup(() => camera.stopFollow());
            this.configureInput();
            this.panel = this.add.text(14, 12, "", { fontFamily: "Georgia, serif", fontSize: "16px", color: "#f7e5b8", backgroundColor: "#102c3d", padding: { x: 12, y: 8 } }).setScrollFactor(0).setDepth(100000);
            this.waterMeter = this.add.graphics().setScrollFactor(0).setDepth(100001);
            this.notice = this.add.text(this.scale.width / 2, this.scale.height - 16, "", { fontFamily: "Arial", fontSize: "16px", color: "#ffffff", backgroundColor: "#173143", padding: { x: 10, y: 6 }, align: "center", wordWrap: { width: this.scale.width - 70 } }).setOrigin(.5, 1).setScrollFactor(0).setDepth(100001);
            this.combat = createSeaCombat({ scene: this, ship: this.ship, state: this.state, map: this.map, world: this.world, depth: this.depth, collision: this.collision, metrics: this.metricSystem, requireVictory: this.requireVictory });
            this.registerCleanup(() => this.combat.destroy());
            const berth = this.map.dock;
            const target = this.add.rectangle(berth.x + berth.width / 2, berth.y + berth.height / 2, berth.width, berth.height, 0xffffff, 0);
            this.physics.add.existing(target, true);
            this.interactions = createInteractionSystem({ scene: this, player: this.ship.bodyObject, inputSystem: this.inputSystem, collisionSystem: this.collision, emitInteractionAvailable: payload => this.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, payload) });
            this.interactions.register({ id: "harbor-anchor", target, mode: "MANUAL", prompt: "Press E to moor and drop anchor", isAvailable: () => this.activeRun && !this.finished && this.getDockingStatus() === "Ready", onInteract: () => this.finishSuccess() });
            const pause = () => { this.activeRun = false; this.clearKeys(); this.ship.bodyObject.body.setVelocity(0, 0); this.world.stop(); this.combat.pause(); this.interactions.pause(); };
            const resume = () => { if (!this.isLevelStarted || this.finished) return; this.activeRun = true; this.inputSystem.resume(); this.combat.resume(); this.interactions.resume(); };
            this.events.on(Phaser.Scenes.Events.PAUSE, pause); this.events.on(Phaser.Scenes.Events.RESUME, resume);
            this.registerCleanup(() => { this.activeRun = false; this.events.off(Phaser.Scenes.Events.PAUSE, pause); this.events.off(Phaser.Scenes.Events.RESUME, resume); });
            this.metricSystem.setMetric("shipIntegrity", this.state.integrity);
            this.metricSystem.setMetric("compassHeading", bearing(this.map.start.x, this.map.start.y, this.map.goal));
            this.metricSystem.setMetric("cannonStatus", "Standby");
            this.updateObjective(this.world.regionAt(this.map.start.y));
            this.ship.render(this.state.heading, this.state.integrity);
            this.world.render(this.ship.bodyObject, this.state.heading, 0, 0, this.world.regionAt(this.map.start.y));
            this.showPanel("Use arrows to sail; follow the gold arrow in the HUD.");
            this.markReady();
        } catch (error) {
            console.error("SeaScene initialization failed", error);
            this.emitGameEvent(GAME_EVENTS.LEVEL_LOAD_FAILED, { code: "LEVEL_LOAD_FAILED", message: "Unable to initialize SeaScene." });
        }
    }
    configureInput() {
        this.bailKey = this.input.keyboard.addKey("R", false, false);
        this.fireKey = this.input.keyboard.addKey("SPACE", false, false);
        const canvas = this.game.canvas;
        // Phaser listens on window first. Prevent browser scrolling only AFTER its listener.
        const blockScroll = event => {
            if (this.activeRun && event.target === canvas && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
        };
        this.clearKeys = () => { this.inputSystem.pause(); this.bailKey.reset(); this.fireKey.reset(); };
        const onFocus = () => { if (this.activeRun) this.inputSystem.resume(); };
        const onBlur = () => { this.clearKeys(); this.state.speed = 0; this.ship.bodyObject.body.setVelocity(0, 0); };
        const onWindowFocus = () => { if (document.activeElement === canvas) onFocus(); };
        window.addEventListener("keydown", blockScroll);
        canvas.addEventListener("focus", onFocus); canvas.addEventListener("blur", onBlur);
        window.addEventListener("blur", onBlur); window.addEventListener("focus", onWindowFocus);
        this.registerCleanup(() => {
            window.removeEventListener("keydown", blockScroll);
            canvas.removeEventListener("focus", onFocus); canvas.removeEventListener("blur", onBlur);
            window.removeEventListener("blur", onBlur); window.removeEventListener("focus", onWindowFocus);
            this.bailKey.reset(); this.input.keyboard?.removeKey?.(this.bailKey, true, false);
            this.fireKey.reset(); this.input.keyboard?.removeKey?.(this.fireKey, true, false);
        });
    }
    onLevelStart() { this.activeRun = true; this.inputSystem.start(); this.interactions.start(); }
    updateObjective(region) {
        const locked = this.requireVictory && !this.world.challenge?.isOpen();
        const defeated = this.requireVictory && this.combat?.isEnemyDefeated();
        const objective = locked && region.index >= 3 ? (defeated ? "Harbor gate opening" : "Defeat the enemy ship to unlock the harbor")
            : defeated && region.index === 3 ? "Enemy defeated — sail to the harbor" : OBJECTIVES[region.index];
        if (this.currentRegion === region.index && this.currentObjective === objective) return;
        this.currentRegion = region.index; this.currentObjective = objective;
        this.metricSystem.setObjective(objective);
    }
    showPanel(warning) {
        const p = this.ship.bodyObject, s = this.state, region = this.world.regionAt(p.y);
        const distance = Math.hypot(p.x - this.map.goal.x, p.y - this.map.goal.y) * 12.4 / (this.map.start.y - this.map.goal.y);
        if (this.extraMetrics.has("waterLevel")) this.metricSystem.setContinuousMetric("waterLevel", s.water, s.time * 1000);
        if (this.extraMetrics.has("destinationDistance")) this.metricSystem.setMetric("destinationDistance", `${distance.toFixed(1)} km`);
        const waterText = this.extraMetrics.has("waterLevel") ? "" : `Water ${Math.round(s.water)}%   ·   `;
        this.panel.setText(`${region.index + 1}/5  ${region.name}  ·  ${distance.toFixed(1)} km\n${waterText}${Math.round(Math.abs(s.speed) / 11)} knots${s.speed < 0 ? " · Reverse" : ""}`);
        this.waterMeter.clear();
        if (!this.extraMetrics.has("waterLevel")) {
            this.waterMeter.fillStyle(0x102c3d, .96).fillRoundedRect(14, 70, 186, 18, 4);
            this.waterMeter.fillStyle(0x41565b).fillRoundedRect(18, 74, 178, 10, 4);
            if (s.water > 0) this.waterMeter.fillStyle(s.water > 80 ? 0xe0785c : s.water > 60 ? 0xe2ba72 : 0x72c4d1).fillRoundedRect(18, 74, Math.max(1, 178 * s.water / 100), 10, 3);
        }
        this.notice.setText(warning || "Follow the gold arrow toward the harbor");
    }
    update(_time, delta) {
        if (!this.activeRun || this.finished || !this.isLevelStarted) return;
        const dt = Math.min(Math.max(delta, 0) / 1000, .075);
        const s = this.state, p = this.ship.bodyObject;
        const forces = this.world.effects(p);
        this.updateObjective(forces.region);
        const hit = this.world.contact(p);
        let warning = forces.warning;
        if (hit && s.time - s.hitAt >= SEA.contactCooldown && (Math.abs(s.speed) > 7 || hit.target.body.velocity && Math.hypot(hit.target.body.velocity.x, hit.target.body.velocity.y) > 7)) {
            damageShip(s, hit.damage); s.hitAt = s.time; s.speed *= .45;
            this.cameras.main.shake(110, .002); warning = "Hull impact — steer clear";
            this.metricSystem.setMetric("shipIntegrity", s.integrity);
        }
        const focused = document.activeElement === this.game.canvas && document.hasFocus();
        const bail = focused && this.bailKey.isDown;
        stepSurvival(s, dt, { bail, waterIn: forces.waterIn, regionIndex: forces.region.index });
        if (s.destroyed) { this.finishFailure(); return; }
        const movement = focused ? this.inputSystem.getMovementInput() : { x: 0, y: 0 };
        const v = stepSteering(s, movement, dt);
        const drift = s.water > SEA.criticalWater || !focused ? 0 : 1;
        p.body.setVelocity(v.x + forces.x * drift, v.y + forces.y * drift);
        this.world.updateTraffic(s.time - dt, dt);
        const firePressed = Phaser.Input.Keyboard.JustDown(this.fireKey) && focused;
        const combatNotice = this.combat.update(dt, firePressed, forces.region);
        if (combatNotice && !warning) warning = combatNotice;
        if (this.world.challenge) {
            const hazard = this.world.challenge.update(p, s.time, this.combat.isEnemyDefeated(), dt);
            if (hazard.damage && s.time - s.hitAt >= SEA.contactCooldown) {
                damageShip(s, hazard.damage); s.hitAt = s.time;
                this.metricSystem.setMetric("shipIntegrity", s.integrity);
                this.cameras.main.shake(110, .002);
            }
            if (hazard.warning) warning = hazard.warning;
            this.updateObjective(forces.region);
        }
        if (s.destroyed) { this.finishFailure(); return; }
        this.ship.render(s.heading, s.integrity, s.water, s.time); this.depth.update();
        this.world.render(p, s.heading, s.speed, s.time, forces.region, this.ship.sprite,
            forces.region.index === 4 && this.getDockingStatus() === "Ready");
        this.metricSystem.setContinuousMetric("shipIntegrity", s.integrity, s.time * 1000);
        this.metricSystem.setContinuousMetric("compassHeading", bearing(p.x, p.y, this.map.goal), s.time * 1000);
        if (s.water > SEA.criticalWater) warning = "Propulsion lost — hold R to bail water";
        else if (bail) warning = "Bailing water — steer away from the current";
        else if (s.water > 60) warning = "Heavy flooding — hold R";
        this.interactions.update();
        if (this.finished) return;
        if (forces.region.index === 4 && !warning) { const status = this.getDockingStatus(); warning = status === "Ready" ? "Press E to moor and drop anchor" : status; }
        if (warning !== this.lastWarning || s.time - this.lastPanelAt >= .1) {
            this.showPanel(warning); this.lastPanelAt = s.time; this.lastWarning = warning;
        }
    }
    stopGameplay() {
        this.finished = true; this.activeRun = false; this.clearKeys();
        this.ship.bodyObject.body.setVelocity(0, 0); this.world.stop(); this.combat.pause(); this.interactions.pause();
    }
    finishFailure() {
        if (this.finished) return;
        this.stopGameplay(); this.state.integrity = 0;
        this.metricSystem.setMetric("shipIntegrity", 0);
        if (this.extraMetrics.has("waterLevel")) this.metricSystem.setMetric("waterLevel", this.state.water);
        this.showPanel("Ship destroyed — restart to try again");
        // Terminal rules take effect immediately; only visual sinking precedes the shared event.
        const sprite = this.ship.sprite;
        const tween = this.tweens.add({ targets: sprite, y: sprite.y + 30, alpha: 0, duration: 650, ease: "Quad.easeIn", onComplete: () => this.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, { reason: "SHIP_DESTROYED" }) });
        this.registerCleanup(() => tween.stop());
    }
    getDockingStatus() {
        if (this.requireVictory && !this.world.challenge?.isOpen()) return "Defeat the enemy ship to unlock the harbor";
        const p = this.ship.bodyObject;
        return dockingStatus(this.state, { x: p.x, y: p.y, vx: p.body.velocity.x, vy: p.body.velocity.y }, this.map.dock);
    }
    finishSuccess() {
        if (this.finished || this.getDockingStatus() !== "Ready") return;
        this.stopGameplay();
        this.metricSystem.setMetric("shipIntegrity", this.state.integrity);
        this.metricSystem.setObjective("Moored — awaiting completion confirmation");
        if (this.extraMetrics.has("waterLevel")) this.metricSystem.setMetric("waterLevel", this.state.water);
        const p = this.ship.bodyObject;
        this.showPanel("Moored — harbor reached");
        const result = { metrics: { shipIntegrity: this.state.integrity } };
        const cleanupAnchor = playAnchorDrop(this, p, () => this.emitGameEvent(GAME_EVENTS.LEVEL_COMPLETED, { result }), this.map);
        this.registerCleanup(cleanupAnchor);
    }
}
