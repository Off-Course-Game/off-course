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
import { sandboxToolsEnabled } from "../systems/sea/seaHarborChallenge.js";
import { playAnchorDrop } from "../systems/sea/seaHarbor.js";
import { playHarborCelebration } from "../systems/sea/seaCelebration.js";
import { hudCoverage } from "../systems/sea/seaHudCover.js";
import { UPGRADE } from "../config/seaUpgradeConfig.js";
import { createSeaHazards, damageScale, knockVector } from "../systems/sea/seaHazards.js";
import { createSeaHazardArt } from "../systems/sea/seaHazardArt.js";
import { createSeaScenery } from "../systems/sea/seaScenery.js";
import { createSeaSounds, loadSeaSounds } from "../systems/sea/seaSounds.js";

const OBJECTIVES = ["Navigate the rocks and reefs", "Dodge ships and sea mines", "Survive the storm — meet waves bow first", "Evade or defeat the pirate", "Dodge the parachutes, then moor (E)"];
const PARTS = [
    ["Part 1 · Rock Passage", "Hold SHIFT for full sails. White foam hides reefs."],
    ["Part 2 · Busy Waters", "Old sea mines drift between the ships."],
    ["Part 3 · The Storm", "Turn your bow into giant waves. Dodge lightning. R bails."],
    ["Part 4 · Pirate Ambush", "Three pirate ships! SPACE fires. Red lines show where they will shoot."],
    ["Part 5 · Hidden Harbor", "Parachutes are falling. Slip through, then moor."]
];
export class SeaScene extends BaseScene {
    constructor() { super("SeaScene"); }
    preload() { loadSeaWorld(this); loadSeaShipAssets(this, "player"); loadSeaShipAssets(this, "enemy"); loadSeaSounds(this); }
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
            // Sandbox only: "?part=1..5" starts at that part.
            const query = new URLSearchParams(window.location.search);
            const sandbox = sandboxToolsEnabled(import.meta.env?.DEV, window.location.pathname);
            // Team decision: the harbor gate, parachutes, pirate fleet and golden keys are part of the level.
            this.requireVictory = true;
            const startPart = sandbox ? Number(query.get("part")) : 0;
            this.world = createSeaWorld(this, this.map, this.collision, this.depth, { harborChallenge: this.requireVictory });
            this.registerCleanup(() => this.world.destroy());
            const definitions = getHudConfig(this.levelId);
            this.extraMetrics = new Set(definitions.map(d => d.metricId));
            this.metricSystem = new MetricSystem({ levelId: this.levelId, attemptId: this.attemptId, definitions, eventBus, gameEvents: GAME_EVENTS });
            this.registerCleanup(() => this.metricSystem.destroy());
            if (startPart >= 2 && startPart <= 5) {
                const region = this.map.regions[startPart - 1];
                this.ship.bodyObject.body.reset(576, region.y + region.height - 100);
            }
            this.hazards = createSeaHazards();
            this.hazardArt = createSeaHazardArt(this, this.map); this.registerCleanup(() => this.hazardArt.destroy());
            this.scenery = createSeaScenery(this, this.map); this.registerCleanup(() => this.scenery.destroy());
            this.sounds = createSeaSounds(this); this.registerCleanup(() => this.sounds.stop());
            this.scale_ = damageScale(this.state.initial);
            this.state.wind = 1;
            this.knock = null; this.drops = []; this.shownRegion = -1; this.boosting = false;
            const camera = this.cameras.main;
            camera.setBounds(0, 0, this.map.width, this.map.height);
            camera.centerOn(this.map.start.x, this.map.start.y);
            camera.startFollow(this.ship.bodyObject, true, .14, .14);
            camera.setFollowOffset(0, 90);
            this.hudCovered = 0; this.hudCheckIn = 0;
            this.registerCleanup(() => camera.stopFollow());
            this.configureInput();
            this.panel = this.add.text(14, 12, "", { fontFamily: "Georgia, serif", fontSize: "16px", color: "#f7e5b8", backgroundColor: "#102c3d", padding: { x: 12, y: 8 } }).setScrollFactor(0).setDepth(100000);
            this.waterMeter = this.add.graphics().setScrollFactor(0).setDepth(100001);
            this.notice = this.add.text(this.scale.width / 2, this.scale.height - 16, "", { fontFamily: "Arial", fontSize: "16px", color: "#ffffff", backgroundColor: "#173143", padding: { x: 10, y: 6 }, align: "center", wordWrap: { width: this.scale.width - 70 } }).setOrigin(.5, 1).setScrollFactor(0).setDepth(100001);
            this.combat = createSeaCombat({ scene: this, ship: this.ship, state: this.state, map: this.map, world: this.world, depth: this.depth, collision: this.collision, metrics: this.metricSystem, requireVictory: this.requireVictory, fleet: SEA.enemyFleet,
                onShot: () => this.sounds.play("cannon"), onHit: () => this.sounds.play("crack"),
                onSunk: (x, y, fleet) => {
                    this.hazards.addLoot(x, y); this.hazards.silenceEastForts(); this.sounds.play("splash", 1);
                    const left = this.requireVictory ? fleet.needed - fleet.sunk : 0;
                    this.hazardArt.showBanner("Pirate sunk!", left > 0 ? `Sink ${left} more` : this.hazards.keysLeft ? `Find the golden keys — ${this.hazards.keysLeft} left` : "Well done");
                } });
            this.registerCleanup(() => this.combat.destroy());
            const berth = this.map.dock;
            const target = this.add.rectangle(berth.x + berth.width / 2, berth.y + berth.height / 2, berth.width, berth.height, 0xffffff, 0);
            this.physics.add.existing(target, true);
            this.interactions = createInteractionSystem({ scene: this, player: this.ship.bodyObject, inputSystem: this.inputSystem, collisionSystem: this.collision, emitInteractionAvailable: payload => this.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, payload) });
            this.interactions.register({ id: "harbor-anchor", target, mode: "MANUAL", prompt: "Press E to moor and drop anchor", isAvailable: () => this.activeRun && !this.finished && this.getDockingStatus() === "Ready", onInteract: () => this.finishSuccess() });
            const pause = () => { this.activeRun = false; this.clearKeys(); this.ship.bodyObject.body.setVelocity(0, 0); this.world.stop(); this.combat.pause(); this.interactions.pause(); this.sounds.pause(); };
            const resume = () => {
                if (!this.isLevelStarted || this.finished) return;
                this.activeRun = true; this.inputSystem.resume(); this.combat.resume(); this.interactions.resume(); this.sounds.resume();
                // Closing a menu leaves the keyboard focus outside the game, which would freeze the helm.
                const focusGame = () => this.game.canvas?.focus?.({ preventScroll: true });
                focusGame(); this.time?.delayedCall(60, focusGame);
            };
            this.events.on(Phaser.Scenes.Events.PAUSE, pause); this.events.on(Phaser.Scenes.Events.RESUME, resume);
            this.registerCleanup(() => { this.activeRun = false; this.events.off(Phaser.Scenes.Events.PAUSE, pause); this.events.off(Phaser.Scenes.Events.RESUME, resume); });
            this.metricSystem.setMetric("shipIntegrity", this.state.integrity);
            this.metricSystem.setMetric("compassHeading", bearing(this.map.start.x, this.map.start.y, this.map.goal));
            this.metricSystem.setMetric("cannonStatus", "Standby");
            this.updateObjective(this.world.regionAt(this.map.start.y));
            this.ship.render(this.state.heading, this.state.integrity);
            this.world.render(this.ship.bodyObject, this.state.heading, 0, 0, this.world.regionAt(this.map.start.y));
            this.scenery.render(0);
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
    onLevelStart() { this.activeRun = true; this.inputSystem.start(); this.interactions.start(); this.sounds.music("calm"); }
    hurtShip(damage) {
        if (!(damage > 0)) return;
        damageShip(this.state, damage * this.scale_);
        this.metricSystem.setMetric("shipIntegrity", this.state.integrity);
        this.cameras.main.shake(160, .004); this.hazardArt.damageFlash();
    }
    applyHazard(event) {
        const s = this.state;
        if (event.type === "crate") {
            s.integrity = Math.min(s.initial, s.integrity + event.heal);
            this.metricSystem.setMetric("shipIntegrity", s.integrity);
            this.hazardArt.burst(event.x, event.y, 0x8dffab, 55); this.sounds.play("collect");
        } else if (event.type === "key") {
            // The keys unlock the harbor gate.
            if (!this.requireVictory) { s.integrity = Math.min(s.initial, s.integrity + UPGRADE.keyHeal); this.metricSystem.setMetric("shipIntegrity", s.integrity); }
            this.hazardArt.burst(event.x, event.y, 0xffd34d, 95); this.sounds.play("collect");
            if (!this.hazards.keysLeft) this.hazardArt.showBanner("All keys found!", this.requireVictory ? "Sail to the harbor gate" : "Now slip into the harbor");
        } else if (event.type === "waveWarning") this.sounds.play("horn", .7);
        else if (event.type === "fortFire") this.sounds.play("cannon", .5);
        else if (event.type === "bolt") { this.sounds.play("thunder", .9); this.hazardArt.strike(event.x, event.y); }
        else if (event.type === "shell") { this.sounds.play("splash", .7); this.hazardArt.splash(event.x, event.y); this.hazardArt.explode(event.x, event.y, 120); }
        else if (event.type === "waveRidden") { this.sounds.play("splash", 1); this.hazardArt.splash(this.ship.bodyObject.x, this.ship.bodyObject.y, 230); s.wind = Math.min(1, s.wind + .5); }
        else if (event.type === "waveHit") { this.sounds.play("splash", 1); this.sounds.play("crack"); s.water = Math.min(99, s.water + event.water); this.knock = event.push; this.hazardArt.splash(this.ship.bodyObject.x, this.ship.bodyObject.y, 260); }
        else {
            const p = this.ship.bodyObject;
            if (event.type === "mine") { this.sounds.play("cannon", 1); this.hazardArt.explode(event.x, event.y, 210); }
            if (event.type === "reef" || event.type === "mine") { this.sounds.play("crack"); s.speed *= event.slow; this.knock = knockVector(p, event, s.heading, event.type === "mine" ? 300 : 170); }
            if (event.water) s.water = Math.min(99, s.water + event.water);
        }
        this.hurtShip(event.damage);
        if (event.message) { this.flashMessage = event.message; this.flashUntil = s.time + 1.8; }
    }
    updateObjective(region) {
        const locked = this.requireVictory && !this.world.challenge?.isOpen();
        const defeated = this.requireVictory && this.combat?.isEnemyDefeated();
        const keys = this.hazards.keys.length, found = keys - this.hazards.keysLeft;
        const fleet = this.combat?.progress?.() ?? { sunk: 0, needed: SEA.enemiesRequired };
        const objective = locked && region.index >= 3 ? (!defeated ? `Sink pirate ships (${Math.min(fleet.sunk, fleet.needed)}/${fleet.needed}) and find the golden keys (${found}/${keys})` : found < keys ? `Find the golden keys (${found}/${keys})` : "Harbor gate opening")
            : defeated && region.index === 3 ? "Enemy defeated — sail to the harbor"
            : region.index === 3 && found < keys ? `Evade the pirate — grab the golden keys (${found}/${keys})` : OBJECTIVES[region.index];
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
        this.scale_ = damageScale(s.initial);
        const forces = this.world.effects(p);
        this.updateObjective(forces.region);
        const hit = this.world.contact(p);
        let warning = forces.warning;
        if (hit && s.time - s.hitAt >= SEA.contactCooldown && (Math.abs(s.speed) > 7 || hit.target.body.velocity && Math.hypot(hit.target.body.velocity.x, hit.target.body.velocity.y) > 7)) {
            s.hitAt = s.time; this.hurtShip(hit.damage);
            const source = hit.target.body.center ?? hit.target;
            this.knock = knockVector(p, source, s.heading); s.speed *= .3;
            this.sounds.play("crack"); warning = "Hull impact — steer clear";
        }
        const focused = document.activeElement === this.game.canvas && document.hasFocus();
        const bail = focused && this.bailKey.isDown;
        stepSurvival(s, dt, { bail, waterIn: forces.waterIn, regionIndex: forces.region.index });
        if (s.destroyed) { this.finishFailure(); return; }
        const movement = focused ? this.inputSystem.getMovementInput() : { x: 0, y: 0 };
        this.boosting = focused && this.inputSystem.isRunPressed() && movement.y < 0 && !bail && s.water <= 60 && s.wind > (this.boosting ? 0 : UPGRADE.windMinStart);
        if (this.boosting && !this.wasBoosting) this.sounds.play("sail", .8);
        this.wasBoosting = this.boosting;
        s.wind = Math.max(0, Math.min(1, s.wind + (this.boosting ? -UPGRADE.windDrain : UPGRADE.windRegen) * dt));
        const v = stepSteering(s, { ...movement, bail, boost: this.boosting }, dt);
        const drift = s.water > SEA.criticalWater || !focused ? 0 : 1;
        let pushX = 0, pushY = 0;
        if (this.knock) {
            this.knock.left -= dt;
            if (this.knock.left <= 0) this.knock = null;
            else { const fade = Math.min(1, this.knock.left / UPGRADE.knockSeconds); pushX = this.knock.x * fade; pushY = this.knock.y * fade; }
        }
        p.body.setVelocity(v.x + forces.x * drift + pushX, v.y + forces.y * drift + pushY);
        this.world.updateTraffic(s.time - dt, dt);
        const firePressed = Phaser.Input.Keyboard.JustDown(this.fireKey) && focused;
        const combatNotice = this.combat.update(dt, firePressed, forces.region);
        if (combatNotice && !warning) warning = combatNotice;
        if (this.world.challenge) {
            const hazard = this.world.challenge.update(p, s.time, this.combat.isEnemyDefeated(), dt, { heading: s.heading, keysLeft: this.hazards.keysLeft, keyCount: this.hazards.keys.length });
            this.drops = hazard.drops;
            if (hazard.damage && s.time - s.hitAt >= SEA.contactCooldown) {
                s.hitAt = s.time; this.hurtShip(hazard.damage); s.speed *= .4;
                this.sounds.play("splash", .8); this.sounds.play("crack");
                this.hazardArt.splash(hazard.hit.x, hazard.hit.y, 210);
            }
            if (hazard.warning) warning = hazard.warning;
            this.updateObjective(forces.region);
        }
        const hazardResult = this.hazards.update(dt, { time: s.time, player: p, velocity: p.body.velocity, heading: s.heading, region: forces.region.index, fortsActive: !this.requireVictory });
        for (const event of hazardResult.events) { if (!s.destroyed) this.applyHazard(event); }
        if (hazardResult.warning) warning = hazardResult.warning;
        else if (s.time < this.flashUntil) warning = this.flashMessage;
        if (s.destroyed) { this.finishFailure(); return; }
        const index = forces.region.index;
        if (index > this.shownRegion) {
            this.shownRegion = index; this.hazardArt.showBanner(...PARTS[index]);
            if (index === 3 && this.requireVictory) this.hazardArt.showBanner(PARTS[3][0], `Sink ${SEA.enemiesRequired} of the 3 pirate ships and find 3 golden keys`);
        }
        this.sounds.music(index === 2 ? "storm" : index >= 3 ? "battle" : "calm");
        this.ship.render(s.heading, s.integrity, s.water, s.time); this.world.unstick(p); this.depth.update();
        // Look further ahead the faster you sail north (or back when sailing south).
        const lead = 90 + Math.max(-90, Math.min(85, -Math.sin(s.heading) * s.speed * .32));
        this.lookAhead = (this.lookAhead ?? 90) + (lead - (this.lookAhead ?? 90)) * Math.min(1, dt * 2.5);
        this.hudCheckIn -= dt;
        if (this.hudCheckIn <= 0) this.fitToHud();
        this.cameras.main.setFollowOffset(0, Math.max(-100, this.lookAhead - this.hudCovered));
        this.hazardArt.render(dt, { hazards: this.hazards, time: s.time, player: p, heading: s.heading, state: s, region: index, boosting: this.boosting, wind: s.wind, fortsActive: !this.requireVictory, drops: this.drops });
        this.scenery.render(s.time);
        this.world.render(p, s.heading, s.speed, s.time, forces.region, this.ship.sprite,
            forces.region.index === 4 && this.getDockingStatus() === "Ready");
        this.metricSystem.setContinuousMetric("shipIntegrity", s.integrity, s.time * 1000);
        this.metricSystem.setContinuousMetric("compassHeading", bearing(p.x, p.y, this.map.goal), s.time * 1000);
        if (s.water > SEA.criticalWater) warning = "Propulsion lost — hold R to bail water";
        else if (bail) warning = "Bailing water — steer away from the current";
        else if (s.water > 60) warning = "Heavy flooding — hold R";
        this.interactions.update();
        if (this.finished) return;
        const docking = forces.region.index === 4 ? this.getDockingStatus() : "";
        if (forces.region.index === 4 && !warning) {
            warning = docking !== "Ready" ? docking : "Press E to moor and drop anchor";
        }
        if (warning !== this.lastWarning || s.time - this.lastPanelAt >= .1) {
            this.showPanel(warning); this.lastPanelAt = s.time; this.lastWarning = warning;
        }
    }
    fitToHud() {
        this.hudCheckIn = .5;
        const covered = hudCoverage(this.game.canvas, this.scale.height);
        if (covered === this.hudCovered) return;
        this.hudCovered = covered;
        // Room below the map lets the ship stay above the HUD at the very start of the voyage.
        this.cameras.main.setBounds(0, 0, this.map.width, this.map.height + covered);
        this.notice.setY(this.scale.height - 8 - covered);
    }
    stopGameplay() {
        this.finished = true; this.activeRun = false; this.clearKeys();
        this.ship.bodyObject.body.setVelocity(0, 0); this.world.stop(); this.combat.pause(); this.combat.hideGuides(); this.interactions.pause();
    }
    finishFailure() {
        if (this.finished) return;
        this.stopGameplay(); this.state.integrity = 0;
        this.sounds.stop(); this.sounds.play("crack", 1); this.sounds.play("splash", 1);
        this.metricSystem.setMetric("shipIntegrity", 0);
        if (this.extraMetrics.has("waterLevel")) this.metricSystem.setMetric("waterLevel", this.state.water);
        this.showPanel("Ship destroyed — restart to try again");
        // Terminal rules take effect immediately; only visual sinking precedes the shared event.
        const sprite = this.ship.sprite;
        const tween = this.tweens.add({ targets: sprite, y: sprite.y + 30, alpha: 0, duration: 650, ease: "Quad.easeIn", onComplete: () => this.emitGameEvent(GAME_EVENTS.LEVEL_FAILED, { reason: "SHIP_DESTROYED" }) });
        this.registerCleanup(() => tween.stop());
    }
    getDockingStatus() {
        if (this.requireVictory && !this.world.challenge?.isOpen()) {
            if (!this.combat?.isEnemyDefeated()) return `Sink ${SEA.enemiesRequired} pirate ships to unlock the harbor`;
            return this.hazards?.keysLeft ? "Find all the golden keys to unlock the harbor" : "Harbor gate opening";
        }
        const p = this.ship.bodyObject;
        return dockingStatus(this.state, { x: p.x, y: p.y, vx: p.body.velocity.x, vy: p.body.velocity.y }, this.map.dock);
    }
    finishSuccess() {
        if (this.finished || this.getDockingStatus() !== "Ready") return;
        this.stopGameplay();
        this.sounds.stop(); this.sounds.play("collect", 1);
        this.metricSystem.setMetric("shipIntegrity", this.state.integrity);
        this.metricSystem.setObjective("Moored — awaiting completion confirmation");
        if (this.extraMetrics.has("waterLevel")) this.metricSystem.setMetric("waterLevel", this.state.water);
        const p = this.ship.bodyObject;
        this.showPanel("Moored — harbor reached");
        // Whole percentages: the value is saved and shown on the success screen.
        const result = { metrics: { shipIntegrity: Math.max(1, Math.round(this.state.integrity)) } };
        const celebrate = () => this.registerCleanup(playHarborCelebration(this, this.map.dock,
            () => this.emitGameEvent(GAME_EVENTS.LEVEL_COMPLETED, { result }),
            () => this.sounds.play("cannon", .25)));
        const cleanupAnchor = playAnchorDrop(this, p, celebrate, this.map);
        this.registerCleanup(cleanupAnchor);
    }
}
