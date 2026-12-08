import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { createInteractionSystem } from "./interactionSystem.js";

class TestTarget {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
        this.body = {
            enable: true,
            center: { x, y }
        };
        this.listeners = new Map();
        this.active = true;
    }

    setPosition(x, y) {
        this.x = x;
        this.y = y;
        this.body.center.x = x;
        this.body.center.y = y;
    }

    once(eventName, callback) {
        const entries = this.listeners.get(eventName) ?? [];
        entries.push({ callback, once: true });
        this.listeners.set(eventName, entries);
    }

    off(eventName, callback) {
        const entries = this.listeners.get(eventName) ?? [];
        this.listeners.set(
            eventName,
            entries.filter(entry => entry.callback !== callback)
        );
    }

    destroy() {
        this.active = false;
        this.body.enable = false;
        const entries = [...(this.listeners.get("destroy") ?? [])];
        this.listeners.delete("destroy");
        for (const entry of entries) entry.callback();
    }
}

function createTestEnvironment() {
    const player = {
        x: 100,
        y: 100,
        active: true,
        body: {
            enable: true,
            center: { x: 100, y: 100 }
        }
    };

    let interactHandler = null;
    let subscribeCount = 0;
    let unsubscribeCount = 0;

    const inputSystem = {
        onInteractPressed(callback) {
            subscribeCount++;
            interactHandler = callback;
            let active = true;

            return () => {
                if (!active) return;
                active = false;
                if (interactHandler === callback) interactHandler = null;
                unsubscribeCount++;
            };
        }
    };

    const overlaps = new Map();
    let nextHandle = 1;
    let unregisterCount = 0;

    const collisionSystem = {
        registerOverlap(target, callback) {
            const handle = nextHandle++;
            overlaps.set(handle, { target, callback });
            return handle;
        },
        unregisterOverlap(handle) {
            if (overlaps.delete(handle)) unregisterCount++;
        }
    };

    const manualOverlapStates = new Map();
    const manualOverlapChecks = [];
    const emittedAvailability = [];
    let availabilityError = null;
    let sceneCleanup = null;

    const scene = {
        physics: {
            world: {
                overlap(first, second) {
                    manualOverlapChecks.push([first, second]);
                    return first === player && manualOverlapStates.get(second) === true;
                }
            }
        },
        registerCleanup(callback) {
            // Matches A03 BaseScene: it stores the callback and returns no disposer.
            sceneCleanup = callback;
        }
    };

    const system = createInteractionSystem({
        scene,
        player,
        inputSystem,
        collisionSystem,
        emitInteractionAvailable(payload) {
            emittedAvailability.push(payload);

            if (availabilityError && payload.available === false) {
                throw availabilityError;
            }
        }
    });

    return {
        player,
        system,
        overlaps,
        emittedAvailability,
        manualOverlapChecks,
        inputSystem,
        scene,
        setManualOverlap(target, isOverlapping) {
            manualOverlapStates.set(target, isOverlapping);
        },
        setAvailabilityError(error) {
            availabilityError = error;
        },
        pressE() {
            interactHandler?.();
        },
        triggerOverlap(id) {
            for (const entry of overlaps.values()) {
                if (entry.target.id === id) {
                    entry.callback();
                    return;
                }
            }
        },
        runSceneCleanup() {
            sceneCleanup?.();
        },
        getSubscribeCount: () => subscribeCount,
        getUnsubscribeCount: () => unsubscribeCount,
        getUnregisterCount: () => unregisterCount
    };
}

function registerManual(env, overrides = {}) {
    const {
        target: providedTarget,
        isOverlapping = true,
        ...configOverrides
    } = overrides;
    const target = providedTarget ?? new TestTarget(120, 100);

    env.setManualOverlap(target, isOverlapping);
    env.system.register({
        id: "water-pump",
        target,
        mode: "MANUAL",
        prompt: "Press E to use the pump",
        isAvailable: () => true,
        onInteract: () => {},
        ...configOverrides
    });

    return target;
}

function registerAuto(env, id = "stone", overrides = {}) {
    const target = new TestTarget();
    target.id = id;
    env.system.register({
        id,
        target,
        mode: "AUTO",
        isAvailable: () => true,
        onInteract: () => {},
        ...overrides
    });
    return target;
}

describe("InteractionSystem", () => {
    it("activates MANUAL only during physical overlap and after a fresh E press", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });

        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");
        assert.equal(activationCount, 0);

        env.pressE();
        env.pressE();

        assert.equal(activationCount, 1);
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("does not activate MANUAL when bodies do not overlap even if positions are close", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, {
            target: new TestTarget(101, 100),
            isOverlapping: false,
            onInteract: () => activationCount++
        });

        env.system.start();
        env.pressE();

        assert.equal(activationCount, 0);
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("allows MANUAL activation on physical overlap even when object centers are far apart", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, {
            target: new TestTarget(10000, 10000),
            isOverlapping: true,
            onInteract: () => activationCount++
        });

        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");
        env.pressE();

        assert.equal(activationCount, 1);
    });

    it("checks overlap using the actual player and target Game Objects", () => {
        const env = createTestEnvironment();
        const target = registerManual(env);

        env.system.start();

        assert.deepEqual(env.manualOverlapChecks[0], [env.player, target]);
    });

    it("activates AUTO on overlap without requiring E", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerAuto(env, "stone", { onInteract: () => activationCount++ });

        env.system.start();
        env.triggerOverlap("stone");

        assert.equal(activationCount, 1);
    });

    it("does not collect an AUTO object twice", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerAuto(env, "coin", { onInteract: () => activationCount++ });
        env.system.start();

        env.triggerOverlap("coin");
        env.triggerOverlap("coin");
        env.triggerOverlap("coin");

        assert.equal(activationCount, 1);
    });

    it("does not activate unavailable interactions", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, {
            isAvailable: () => false,
            onInteract: () => activationCount++
        });
        env.system.start();
        env.pressE();

        assert.equal(activationCount, 0);
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("treats non-boolean availability values as unavailable", () => {
        const env = createTestEnvironment();
        registerManual(env, { isAvailable: () => "yes" });
        env.system.start();
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("selects the closest physically overlapping available target", () => {
        const env = createTestEnvironment();
        const far = new TestTarget(140, 100);
        const near = new TestTarget(110, 100);
        env.setManualOverlap(far, true);
        env.setManualOverlap(near, true);

        env.system.register({
            id: "far",
            target: far,
            mode: "MANUAL",
            prompt: "Far",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.register({
            id: "near",
            target: near,
            mode: "MANUAL",
            prompt: "Near",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.start();

        assert.equal(env.system.getCurrentTarget(), "near");
        assert.deepEqual(env.emittedAvailability, [
            { interactionId: "near", available: true, prompt: "Near" }
        ]);
    });

    it("uses registration order as the deterministic equal-distance tie-break", () => {
        const env = createTestEnvironment();
        const first = new TestTarget(90, 100);
        const second = new TestTarget(110, 100);
        env.setManualOverlap(first, true);
        env.setManualOverlap(second, true);

        env.system.register({
            id: "first",
            target: first,
            mode: "MANUAL",
            prompt: "First",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.register({
            id: "second",
            target: second,
            mode: "MANUAL",
            prompt: "Second",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.start();

        assert.equal(env.system.getCurrentTarget(), "first");
    });

    it("emits available=true on entering overlap and false on leaving", () => {
        const env = createTestEnvironment();
        const target = registerManual(env, { isOverlapping: false });
        env.system.start();
        assert.equal(env.system.getCurrentTarget(), null);

        env.setManualOverlap(target, true);
        env.system.update(16);
        env.setManualOverlap(target, false);
        env.system.update(16);

        assert.deepEqual(env.emittedAvailability, [
            {
                interactionId: "water-pump",
                available: true,
                prompt: "Press E to use the pump"
            },
            { interactionId: "water-pump", available: false, prompt: null }
        ]);
    });

    it("switches prompts by removing the old target before showing the new one", () => {
        const env = createTestEnvironment();
        const first = new TestTarget(110, 100);
        const second = new TestTarget(200, 100);
        env.setManualOverlap(first, true);
        env.setManualOverlap(second, false);

        env.system.register({
            id: "first",
            target: first,
            mode: "MANUAL",
            prompt: "First prompt",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.register({
            id: "second",
            target: second,
            mode: "MANUAL",
            prompt: "Second prompt",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.start();

        env.setManualOverlap(first, false);
        env.setManualOverlap(second, true);
        env.system.update(16);

        assert.deepEqual(env.emittedAvailability, [
            { interactionId: "first", available: true, prompt: "First prompt" },
            { interactionId: "first", available: false, prompt: null },
            { interactionId: "second", available: true, prompt: "Second prompt" }
        ]);
    });

    it("emits prompt=null when a valid manual interaction has no prompt text", () => {
        const env = createTestEnvironment();
        registerManual(env, { prompt: null });
        env.system.start();

        assert.deepEqual(env.emittedAvailability[0], {
            interactionId: "water-pump",
            available: true,
            prompt: null
        });
    });

    it("hides the prompt when availability changes to false", () => {
        const env = createTestEnvironment();
        let available = true;
        registerManual(env, { isAvailable: () => available });
        env.system.start();
        available = false;
        env.system.update(16);

        assert.equal(env.system.getCurrentTarget(), null);
        assert.deepEqual(env.emittedAvailability.at(-1), {
            interactionId: "water-pump",
            available: false,
            prompt: null
        });
    });

    it("clears the current target even when publishing its removal throws", () => {
        const env = createTestEnvironment();
        const target = registerManual(env);
        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");

        env.setManualOverlap(target, false);
        env.setAvailabilityError(new Error("event listener failed"));

        assert.throws(
            () => env.system.update(16),
            /event listener failed/
        );
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("does not evaluate isAvailable for MANUAL targets outside physical overlap", () => {
        const env = createTestEnvironment();
        let availabilityChecks = 0;
        const target = registerManual(env, {
            isOverlapping: false,
            isAvailable() {
                availabilityChecks++;
                return true;
            }
        });

        env.system.start();
        assert.equal(availabilityChecks, 0);

        env.setManualOverlap(target, true);
        env.system.update(16);
        assert.equal(availabilityChecks, 1);
    });

    it("unregisters an AUTO interaction and its overlap handle", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerAuto(env, "stone", { onInteract: () => activationCount++ });
        assert.equal(env.overlaps.size, 1);

        assert.equal(env.system.unregister("stone"), true);
        assert.equal(env.overlaps.size, 0);
        env.system.start();
        env.triggerOverlap("stone");
        assert.equal(activationCount, 0);
        assert.equal(env.system.unregister("stone"), false);
    });

    it("automatically unregisters an interaction when its target is destroyed", () => {
        const env = createTestEnvironment();
        const target = registerAuto(env, "barrel");
        assert.equal(env.overlaps.size, 1);
        target.destroy();
        assert.equal(env.overlaps.size, 0);
        env.triggerOverlap("barrel");
    });

    it("subscribes to input when a MANUAL interaction is registered after start", () => {
        const env = createTestEnvironment();
        env.system.start();
        assert.equal(env.getSubscribeCount(), 0);

        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });
        assert.equal(env.getSubscribeCount(), 1);
        env.pressE();
        assert.equal(activationCount, 1);
    });

    it("subscribes to input when a MANUAL interaction is added while paused", () => {
        const env = createTestEnvironment();
        env.system.start();
        env.system.pause();
        registerManual(env);
        assert.equal(env.getSubscribeCount(), 0);
        env.system.resume();
        assert.equal(env.getSubscribeCount(), 1);
        env.pressE();
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("unsubscribes from input after the last MANUAL interaction is removed", () => {
        const env = createTestEnvironment();
        registerManual(env);
        env.system.start();
        assert.equal(env.getSubscribeCount(), 1);

        env.system.unregister("water-pump");
        assert.equal(env.getUnsubscribeCount(), 1);
    });

    it("blocks interactions while paused, hides the prompt, and restores it on resume", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });
        env.system.start();
        env.system.pause();
        env.pressE();
        assert.equal(activationCount, 0);
        assert.equal(env.system.getCurrentTarget(), null);

        env.system.resume();
        assert.equal(env.system.getCurrentTarget(), "water-pump");
        env.pressE();
        assert.equal(activationCount, 1);
    });

    it("re-arms a consumed interaction through reset(id)", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });
        env.system.start();
        env.pressE();
        assert.equal(activationCount, 1);
        assert.equal(env.system.getCurrentTarget(), null);

        assert.equal(env.system.reset("water-pump"), true);
        assert.equal(env.system.getCurrentTarget(), "water-pump");
        env.pressE();
        assert.equal(activationCount, 2);
    });

    it("resets all consumed interactions when reset() has no id", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });
        env.system.start();
        env.pressE();
        env.system.reset();
        env.pressE();
        assert.equal(activationCount, 2);
    });

    it("keeps a consumed AUTO overlap registered so reset can re-arm it", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerAuto(env, "stone", {
            onInteract: () => activationCount++
        });

        env.system.start();
        env.triggerOverlap("stone");
        env.triggerOverlap("stone");

        assert.equal(activationCount, 1);
        assert.equal(env.overlaps.size, 1);

        assert.equal(env.system.reset("stone"), true);
        env.triggerOverlap("stone");

        assert.equal(activationCount, 2);
        assert.equal(env.overlaps.size, 1);
    });

    it("does not consume an interaction when its callback throws", () => {
        const env = createTestEnvironment();
        let shouldThrow = true;
        let activationCount = 0;
        registerManual(env, {
            onInteract() {
                activationCount++;
                if (shouldThrow) throw new Error("temporary failure");
            }
        });
        env.system.start();

        assert.throws(() => env.pressE(), /temporary failure/);
        shouldThrow = false;
        env.pressE();
        assert.equal(activationCount, 2);
    });

    it("prevents re-entrant activation from inside the callback", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, {
            onInteract() {
                activationCount++;
                env.pressE();
            }
        });
        env.system.start();
        env.pressE();
        assert.equal(activationCount, 1);
    });

    it("does not activate if overlap ends between the prompt update and E press", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        const target = registerManual(env, {
            onInteract: () => activationCount++
        });
        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");

        env.setManualOverlap(target, false);
        env.pressE();

        assert.equal(activationCount, 0);
        assert.equal(env.system.getCurrentTarget(), null);
        assert.deepEqual(env.emittedAvailability.at(-1), {
            interactionId: "water-pump",
            available: false,
            prompt: null
        });
    });

    it("cleans input and collision registrations on destroy and tolerates later scene cleanup", () => {
        const env = createTestEnvironment();
        registerManual(env);
        registerAuto(env, "stone");
        env.system.start();
        env.system.destroy();

        assert.equal(env.getUnsubscribeCount(), 1);
        assert.equal(env.getUnregisterCount(), 1);
        assert.equal(env.overlaps.size, 0);
        assert.equal(env.system.getCurrentTarget(), null);
        assert.doesNotThrow(() => env.runSceneCleanup());
    });

    it("destroys itself when the owning scene runs registered cleanup", () => {
        const env = createTestEnvironment();
        registerAuto(env, "stone");
        env.system.start();
        env.runSceneCleanup();
        assert.equal(env.overlaps.size, 0);
        assert.equal(env.system.unregister("stone"), false);
    });

    it("is safe when destroy is called more than once", () => {
        const env = createTestEnvironment();
        registerAuto(env, "stone");
        env.system.start();
        env.system.destroy();
        env.system.destroy();
        assert.equal(env.getUnregisterCount(), 1);
    });

    it("rejects duplicate ids and invalid configurations", () => {
        const env = createTestEnvironment();
        registerManual(env);
        assert.throws(() => registerManual(env), /already registered/);
        assert.throws(() => env.system.register({}), /id must be a non-empty string/);
        assert.throws(() => env.system.register({
            id: "bad-prompt",
            target: new TestTarget(),
            mode: "MANUAL",
            prompt: 42,
            isAvailable: () => true,
            onInteract: () => {}
        }), /invalid prompt/);
        assert.throws(() => env.system.register({
            id: "bad-legacy-range",
            target: new TestTarget(),
            mode: "MANUAL",
            range: -1,
            isAvailable: () => true,
            onInteract: () => {}
        }), /invalid legacy range/);
    });

    it("rejects MANUAL registration without the prompt event adapter", () => {
        const env = createTestEnvironment();
        const system = createInteractionSystem({
            scene: env.scene,
            player: env.player,
            inputSystem: env.inputSystem
        });

        assert.throws(() => system.register({
            id: "pump",
            target: new TestTarget(),
            mode: "MANUAL",
            isAvailable: () => true,
            onInteract: () => {}
        }), /emitInteractionAvailable/);
    });

    it("rejects MANUAL registration without the Phaser overlap API", () => {
        const env = createTestEnvironment();
        const system = createInteractionSystem({
            scene: { registerCleanup: () => {} },
            player: env.player,
            inputSystem: env.inputSystem,
            emitInteractionAvailable: () => {}
        });

        assert.throws(() => system.register({
            id: "pump",
            target: new TestTarget(),
            mode: "MANUAL",
            isAvailable: () => true,
            onInteract: () => {}
        }), /scene\.physics\.world\.overlap/);
    });

    it("rejects MANUAL registration when the player has no Arcade Physics body", () => {
        const env = createTestEnvironment();
        const system = createInteractionSystem({
            scene: env.scene,
            player: { x: 100, y: 100 },
            inputSystem: env.inputSystem,
            emitInteractionAvailable: () => {}
        });

        assert.throws(() => system.register({
            id: "pump",
            target: new TestTarget(),
            mode: "MANUAL",
            isAvailable: () => true,
            onInteract: () => {}
        }), /physics-enabled player/);
    });

    it("rejects MANUAL registration when the target has no Arcade Physics body", () => {
        const env = createTestEnvironment();
        const target = { x: 120, y: 100, active: true };

        assert.throws(() => env.system.register({
            id: "pump",
            target,
            mode: "MANUAL",
            isAvailable: () => true,
            onInteract: () => {}
        }), /physics-enabled target/);
    });

    it("rejects AUTO registration without both collision registration methods", () => {
        const env = createTestEnvironment();
        const system = createInteractionSystem({
            scene: env.scene,
            player: env.player,
            emitInteractionAvailable: () => {},
            collisionSystem: { registerOverlap: () => 1 }
        });
        assert.throws(() => system.register({
            id: "auto",
            target: new TestTarget(),
            mode: "AUTO",
            isAvailable: () => true,
            onInteract: () => {}
        }), /registerOverlap and unregisterOverlap/);
    });

    it("rejects registration after destroy", () => {
        const env = createTestEnvironment();
        env.system.destroy();
        assert.throws(() => registerManual(env), /after destroy/);
    });

    it("does not offer or activate a disabled target", () => {
        const env = createTestEnvironment();
        const target = registerManual(env);
        env.system.start();
        target.body.enable = false;
        env.system.update(16);
        env.pressE();

        assert.equal(env.system.getCurrentTarget(), null);
        assert.deepEqual(env.emittedAvailability.at(-1), {
            interactionId: "water-pump",
            available: false,
            prompt: null
        });
    });

    it("does not create duplicate input subscriptions for multiple MANUAL targets", () => {
        const env = createTestEnvironment();
        registerManual(env);
        env.system.start();

        const chest = new TestTarget(130, 100);
        env.setManualOverlap(chest, true);
        env.system.register({
            id: "chest",
            target: chest,
            mode: "MANUAL",
            prompt: "Open chest",
            isAvailable: () => true,
            onInteract: () => {}
        });

        assert.equal(env.getSubscribeCount(), 1);
    });

    it("emits removal when the active MANUAL interaction is unregistered", () => {
        const env = createTestEnvironment();
        registerManual(env);
        env.system.start();
        env.system.unregister("water-pump");

        assert.deepEqual(env.emittedAvailability.at(-1), {
            interactionId: "water-pump",
            available: false,
            prompt: null
        });
        assert.equal(env.system.getCurrentTarget(), null);
    });

    it("pauses AUTO overlap activation and resumes it afterward", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerAuto(env, "crate", { onInteract: () => activationCount++ });
        env.system.start();
        env.system.pause();
        env.triggerOverlap("crate");
        assert.equal(activationCount, 0);
        env.system.resume();
        env.triggerOverlap("crate");
        assert.equal(activationCount, 1);
    });

    it("keeps a MANUAL target available when another target is unregistered", () => {
        const env = createTestEnvironment();
        const first = new TestTarget(110, 100);
        const second = new TestTarget(120, 100);
        env.setManualOverlap(first, true);
        env.setManualOverlap(second, true);

        env.system.register({
            id: "first",
            target: first,
            mode: "MANUAL",
            prompt: "First",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.register({
            id: "second",
            target: second,
            mode: "MANUAL",
            prompt: "Second",
            isAvailable: () => true,
            onInteract: () => {}
        });
        env.system.start();
        env.system.unregister("first");

        assert.equal(env.system.getCurrentTarget(), "second");
        assert.deepEqual(env.emittedAvailability.slice(-2), [
            { interactionId: "first", available: false, prompt: null },
            { interactionId: "second", available: true, prompt: "Second" }
        ]);
    });

    it("does not emit duplicate availability events on consecutive updates", () => {
        const env = createTestEnvironment();
        registerManual(env);
        env.system.start();
        env.system.update(16);
        env.system.update(16);
        assert.equal(env.emittedAvailability.length, 1);
    });

    it("automatically unregisters a MANUAL interaction when its target is destroyed", () => {
        const env = createTestEnvironment();
        const target = registerManual(env);
        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");

        target.destroy();

        assert.equal(env.system.getCurrentTarget(), null);
        assert.equal(env.getUnsubscribeCount(), 1);
        assert.deepEqual(env.emittedAvailability.at(-1), {
            interactionId: "water-pump",
            available: false,
            prompt: null
        });
    });

    it("does not offer or activate MANUAL interactions when the player body is disabled", () => {
        const env = createTestEnvironment();
        let activationCount = 0;
        registerManual(env, { onInteract: () => activationCount++ });
        env.player.body.enable = false;
        env.system.start();
        env.pressE();

        assert.equal(env.system.getCurrentTarget(), null);
        assert.equal(activationCount, 0);
        assert.equal(env.emittedAvailability.length, 0);
    });

    it("does not use the legacy range value to decide MANUAL availability", () => {
        const env = createTestEnvironment();
        const target = registerManual(env, {
            range: 0,
            isOverlapping: true
        });

        env.system.start();
        assert.equal(env.system.getCurrentTarget(), "water-pump");

        env.setManualOverlap(target, false);
        env.system.update(16);
        assert.equal(env.system.getCurrentTarget(), null);
    });
});
