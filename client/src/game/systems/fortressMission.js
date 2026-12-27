// // Level 4 gameplay: patrolling guards, detection and the map fragment (D05-D07).
// import Phaser from 'phaser';
// import { createPlayer } from '../entities/Player.js';
// import { createInteractionSystem } from './interactionSystem.js';
// import { MetricSystem } from './MetricSystem.js';
// import { actorDepth } from './isoDepth.js';
// import { footprintBoxes, referenceWidths } from '../config/fortressFootprints.js';
// import { getHudConfig } from '../config/hudConfig.js';
// import { GAME_EVENTS } from '../config/gameEvents.js';
// import { eventBus } from '../utils/eventBus.js';

// // Tuning (distances in tiles)
// const GUARD_SPEED = 1.0;          // tiles per second
// const VIEW_RANGE = 3.2;
// const VIEW_HALF_ANGLE = 0.48;      // radians
// const DETECT_MS = 1200;             // continuous time in view before failing
// const GUARD_TINT = 0xff8a70;       // placeholder until guard art is merged
// const SHOW_PROMPT_IN_SCENE = true; // turn off once the shared HUD shows prompts
// const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];

// /** Distance a ray travels before hitting a box (slab test). */
// function rayDistance(x, y, dx, dy, max, boxes) {
//     let best = max;
//     for (const b of boxes) {
//         const tx1 = (b.x0 - x) / dx, tx2 = (b.x1 - x) / dx;
//         const ty1 = (b.y0 - y) / dy, ty2 = (b.y1 - y) / dy;
//         const near = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
//         const far = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
//         if (far >= Math.max(near, 0) && near < best) best = Math.max(near, 0);
//     }
//     return best;
// }

// function canSee(guard, target, blockers) {
//     const dx = target.x - guard.x, dy = target.y - guard.y;
//     const distance = Math.hypot(dx, dy);
//     if (distance > VIEW_RANGE) return false;
//     if (distance < 0.001) return true;
//     if ((dx * guard.dx + dy * guard.dy) / distance < Math.cos(VIEW_HALF_ANGLE)) return false;
//     return rayDistance(guard.x, guard.y, dx / distance, dy / distance, distance, blockers) >= distance;
// }

// export function createFortressMission(scene) {
//     const tile = scene.map.tileheight;
//     const prop = (o, name) => o.properties.find(p => p.name === name)?.value;
//     const player = scene.playerRuntime.player;

//     // Vision blockers, using the same calibrated footprints as collision.
//     const cover = new Set(scene.layer('VisionBlockers').objects.map(o => prop(o, 'layoutIndex')));
//     const objects = scene.layer('Environment').objects.map(o => ({
//         ...o, key: prop(o, 'assetKey'), index: prop(o, 'layoutIndex')
//     }));
//     const solidIds = new Set(scene.layer('CollisionObjects').objects.map(o => prop(o, 'layoutIndex')));
//     const ref = referenceWidths(objects, o => solidIds.has(o.index));
//     const blockers = objects.filter(o => cover.has(o.index)).flatMap(o =>
//         footprintBoxes(o.key, o.x / tile, o.y / tile, o.width / (ref[o.key] ?? o.width)));

//     const depthAt = (x, y, sprite) => actorDepth(
//         scene.props, { x0: x - .15, y0: y - .15, x1: x + .15, y1: y + .15 }, sprite.getBounds());

//     // Guards
//     const cones = scene.add.graphics().setDepth(-90);
//     const guards = scene.layer('GuardPaths').objects.map(o => {
//         const path = o.polyline.map(p => ({ x: (o.x + p.x) / tile, y: (o.y + p.y) / tile }));
//         const start = scene.toWorld(path[0].x, path[0].y);
//         const sprite = createPlayer(scene, start.x, start.y, .4);
//         sprite.body.enable = false;
//         sprite.setTint(GUARD_TINT);
//         return { sprite, path, next: 1, x: path[0].x, y: path[0].y, dx: 1, dy: 0 };
//     });

//     function moveGuard(guard, delta) {
//         let step = GUARD_SPEED * delta / 1000;
//         for (let i = 0; i < guard.path.length && step > 0; i++) {
//             const target = guard.path[guard.next];
//             const dx = target.x - guard.x, dy = target.y - guard.y;
//             const distance = Math.hypot(dx, dy);
//             if (distance > 0.001) { guard.dx = dx / distance; guard.dy = dy / distance; }
//             if (distance > step) {
//                 guard.x += guard.dx * step;
//                 guard.y += guard.dy * step;
//                 break;
//             }
//             guard.x = target.x;
//             guard.y = target.y;
//             step -= distance;
//             guard.next = (guard.next + 1) % guard.path.length;
//         }
//     }

//     function drawGuard(guard, action, alert) {
//         const { sprite } = guard;
//         const p = scene.toWorld(guard.x, guard.y);
//         sprite.setPosition(p.x, p.y);
//         const angle = Math.atan2((guard.dx + guard.dy) / 2, guard.dx - guard.dy);
//         sprite.play(`player-${action}-${DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]}`, true);
//         sprite.setDepth(depthAt(guard.x, guard.y, sprite));

//         const view = scene.cameras.main.worldView;
//         if (Math.abs(p.x - view.centerX) > view.width / 2 + 350 ||
//             Math.abs(p.y - view.centerY) > view.height / 2 + 250) return;
//         const nearby = blockers.filter(b =>
//             Math.abs(b.x0 - guard.x) < VIEW_RANGE + 2 && Math.abs(b.y0 - guard.y) < VIEW_RANGE + 2);
//         const facing = Math.atan2(guard.dy, guard.dx);
//         const points = [p];
//         for (let i = 0; i <= 20; i++) {
//             const a = facing - VIEW_HALF_ANGLE + i / 20 * VIEW_HALF_ANGLE * 2;
//             const dx = Math.cos(a), dy = Math.sin(a);
//             const d = rayDistance(guard.x, guard.y, dx, dy, VIEW_RANGE, nearby);
//             points.push(scene.toWorld(guard.x + dx * d, guard.y + dy * d));
//         }
//         cones.fillStyle(alert ? 0xff3b30 : 0xffd45c, alert ? .35 : .16);
//         cones.fillPoints(points, true);
//     }

//     // Metrics and objective (initial values are published before LEVEL_READY)
//     const metrics = new MetricSystem({
//         levelId: scene.levelId, attemptId: scene.attemptId,
//         definitions: getHudConfig(4), eventBus, gameEvents: GAME_EVENTS
//     });
//     scene.registerCleanup(() => metrics.destroy());
//     metrics.setMetric('detectionStatus', 'Hidden');
//     metrics.setMetric('mapCollected', false);
//     metrics.setObjective('Recover the missing map fragment.');
//     // Map fragment (placeholder art)
//     const goal = scene.layer('Goal').objects[0];
//     const goalTile = { x: goal.x / tile, y: goal.y / tile };
//     const at = scene.toWorld(goalTile.x, goalTile.y);
//     const fragment = scene.add.rectangle(at.x, at.y - 14, 20, 15, 0xf2d99a)
//         .setStrokeStyle(2, 0x7a5520).setAngle(-12);
//     fragment.setDepth(850_001).setScale(1.4);
//     const glow = scene.add.circle(at.x, at.y - 16, 24, 0xffe08a, .35).setDepth(850_000);
//     scene.tweens.add({ targets: glow, scale: 1.6, alpha: .1, duration: 900, yoyo: true, repeat: -1 }); scene.tweens.add({ targets: fragment, y: at.y - 20, duration: 800, yoyo: true, repeat: -1 });
//     const zone = scene.add.zone(at.x, at.y, 90, 60);
//     scene.physics.add.existing(zone, true);
//     const prompt = scene.add.text(at.x, at.y - 55, '', { fontSize: '14px', color: '#fff3c4', backgroundColor: '#000a' })
//         .setOrigin(.5).setDepth(900_000);

//     let over = false;
//     let seenMs = 0;

//     function finish(event, data) {
//         over = true;
//         scene.playerRuntime.pause();
//         for (const { sprite } of guards) sprite.anims.pause();
//         scene.emitGameEvent(event, data);
//     }

//     const interactions = createInteractionSystem({
//         scene,
//         player,
//         inputSystem: scene.playerRuntime,
//         collisionSystem: scene.playerRuntime,
//         emitInteractionAvailable: payload => {
//             scene.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, payload);
//             if (SHOW_PROMPT_IN_SCENE && prompt.active) prompt.setText(payload.prompt ?? '');
//         }
//     });
//     interactions.register({
//         id: 'fortress-map-fragment',
//         target: zone,
//         mode: 'MANUAL',
//         prompt: 'Press E to take the map fragment',
//         isAvailable: () => !over,
//         onInteract: () => {
//             fragment.setVisible(false);
//             glow.setVisible(false);
//             metrics.setMetric('mapCollected', true);
//             finish(GAME_EVENTS.LEVEL_COMPLETED, { result: { metrics: { mapCollected: true } } });
//         }
//     });

//     const onPause = () => interactions.pause();
//     const onResume = () => interactions.resume();
//     scene.events.on(Phaser.Scenes.Events.PAUSE, onPause);
//     scene.events.on(Phaser.Scenes.Events.RESUME, onResume);
//     scene.registerCleanup(() => {
//         scene.events.off(Phaser.Scenes.Events.PAUSE, onPause);
//         scene.events.off(Phaser.Scenes.Events.RESUME, onResume);
//     });

//     for (const guard of guards) drawGuard(guard, 'idle', false);

//     return {
//         start() { interactions.start(); },

//         update(delta) {
//             if (over) return;
//             interactions.update(delta);
//             if (over) return;

//             const feet = scene.toTile(player.body.center.x, player.body.center.y);
//             cones.clear();
//             let seen = false;
//             for (const guard of guards) {
//                 moveGuard(guard, delta);
//                 const alert = canSee(guard, feet, blockers);
//                 seen ||= alert;
//                 drawGuard(guard, 'walk', alert);
//             }

//             seenMs = seen ? seenMs + delta : 0;
//             metrics.setMetric('detectionStatus', seen ? 'Exposed' : 'Hidden');
//             if (seenMs >= DETECT_MS) {
//                 scene.cameras.main.flash(300, 150, 20, 20);
//                 finish(GAME_EVENTS.LEVEL_FAILED, { reason: 'PLAYER_DETECTED' });
//             }
//         }
//     };
// }


// Level 4 gameplay: patrolling guards, detection and the map fragment (D05-D07).
import Phaser from 'phaser';
import { createPlayer } from '../entities/Player.js';
import { createInteractionSystem } from './interactionSystem.js';
import { MetricSystem } from './MetricSystem.js';
import { actorDepth } from './isoDepth.js';
import { footprintBoxes, referenceWidths } from '../config/fortressFootprints.js';
import { getHudConfig } from '../config/hudConfig.js';
import { GAME_EVENTS } from '../config/gameEvents.js';
import { eventBus } from '../utils/eventBus.js';

// Tuning (distances in tiles)
const GUARD_SPEED = 1.36;          // tiles per second
const VIEW_RANGE = 4.25;
const VIEW_HALF_ANGLE = 0.61;      // radians
const DETECT_MS = 500;             // continuous time in view before failing
const GUARD_TINT = 0xff8a70;       // placeholder until guard art is merged
const SHOW_PROMPT_IN_SCENE = true; // turn off once the shared HUD shows prompts
const LIVES = 3;
const SAFE_MS = 2000;              // no detection right after losing a life
const ALERT_MS = 5000;
// Screen directions, same order as DIRS
const ARROWS = ['\u2192', '\u2198', '\u2193', '\u2199', '\u2190', '\u2196', '\u2191', '\u2197'];
const DIRS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];

/** Distance a ray travels before hitting a box (slab test). */
function rayDistance(x, y, dx, dy, max, boxes) {
    let best = max;
    for (const b of boxes) {
        const tx1 = (b.x0 - x) / dx, tx2 = (b.x1 - x) / dx;
        const ty1 = (b.y0 - y) / dy, ty2 = (b.y1 - y) / dy;
        const near = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
        const far = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
        if (far >= Math.max(near, 0) && near < best) best = Math.max(near, 0);
    }
    return best;
}

function canSee(guard, target, blockers) {
    const dx = target.x - guard.x, dy = target.y - guard.y;
    const distance = Math.hypot(dx, dy);
    if (distance > VIEW_RANGE) return false;
    if (distance < 0.001) return true;
    if ((dx * guard.dx + dy * guard.dy) / distance < Math.cos(VIEW_HALF_ANGLE)) return false;
    return rayDistance(guard.x, guard.y, dx / distance, dy / distance, distance, blockers) >= distance;
}

export function createFortressMission(scene) {
    const tile = scene.map.tileheight;
    const prop = (o, name) => o.properties.find(p => p.name === name)?.value;
    const player = scene.playerRuntime.player;

    // Vision blockers, using the same calibrated footprints as collision.
    const cover = new Set(scene.layer('VisionBlockers').objects.map(o => prop(o, 'layoutIndex')));
    const objects = scene.layer('Environment').objects.map(o => ({
        ...o, key: prop(o, 'assetKey'), index: prop(o, 'layoutIndex')
    }));
    const solidIds = new Set(scene.layer('CollisionObjects').objects.map(o => prop(o, 'layoutIndex')));
    const ref = referenceWidths(objects, o => solidIds.has(o.index));
    const blockers = objects.filter(o => cover.has(o.index)).flatMap(o =>
        footprintBoxes(o.key, o.x / tile, o.y / tile, o.width / (ref[o.key] ?? o.width)));

    const depthAt = (x, y, sprite) => actorDepth(
        scene.props, { x0: x - .15, y0: y - .15, x1: x + .15, y1: y + .15 }, sprite.getBounds());

    // Guards
    const cones = scene.add.graphics().setDepth(-90);
    const guards = scene.layer('GuardPaths').objects.map(o => {
        const path = o.polyline.map(p => ({ x: (o.x + p.x) / tile, y: (o.y + p.y) / tile }));
        const start = scene.toWorld(path[0].x, path[0].y);
        const sprite = createPlayer(scene, start.x, start.y, .4);
        sprite.body.enable = false;
        sprite.setTint(GUARD_TINT);
        return { sprite, path, next: 1, x: path[0].x, y: path[0].y, dx: 1, dy: 0 };
    });

    function moveGuard(guard, delta) {
        let step = GUARD_SPEED * delta / 1000;
        for (let i = 0; i < guard.path.length && step > 0; i++) {
            const target = guard.path[guard.next];
            const dx = target.x - guard.x, dy = target.y - guard.y;
            const distance = Math.hypot(dx, dy);
            if (distance > 0.001) { guard.dx = dx / distance; guard.dy = dy / distance; }
            if (distance > step) {
                guard.x += guard.dx * step;
                guard.y += guard.dy * step;
                break;
            }
            guard.x = target.x;
            guard.y = target.y;
            step -= distance;
            guard.next = (guard.next + 1) % guard.path.length;
        }
    }

    function drawGuard(guard, action, alert) {
        const { sprite } = guard;
        const p = scene.toWorld(guard.x, guard.y);
        sprite.setPosition(p.x, p.y);
        const angle = Math.atan2((guard.dx + guard.dy) / 2, guard.dx - guard.dy);
        sprite.play(`player-${action}-${DIRS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]}`, true);
        sprite.setDepth(depthAt(guard.x, guard.y, sprite));

        const view = scene.cameras.main.worldView;
        if (Math.abs(p.x - view.centerX) > view.width / 2 + 350 ||
            Math.abs(p.y - view.centerY) > view.height / 2 + 250) return;
        const nearby = blockers.filter(b =>
            Math.abs(b.x0 - guard.x) < VIEW_RANGE + 2 && Math.abs(b.y0 - guard.y) < VIEW_RANGE + 2);
        const facing = Math.atan2(guard.dy, guard.dx);
        const points = [p];
        for (let i = 0; i <= 20; i++) {
            const a = facing - VIEW_HALF_ANGLE + i / 20 * VIEW_HALF_ANGLE * 2;
            const dx = Math.cos(a), dy = Math.sin(a);
            const d = rayDistance(guard.x, guard.y, dx, dy, VIEW_RANGE, nearby);
            points.push(scene.toWorld(guard.x + dx * d, guard.y + dy * d));
        }
        cones.fillStyle(alert ? 0xff3b30 : 0xffd45c, alert ? .35 : .16);
        cones.fillPoints(points, true);
    }

    // Metrics and objective (initial values are published before LEVEL_READY)
    const metrics = new MetricSystem({
        levelId: scene.levelId, attemptId: scene.attemptId,
        definitions: getHudConfig(4), eventBus, gameEvents: GAME_EVENTS
    });
    scene.registerCleanup(() => metrics.destroy());
    metrics.setMetric('detectionStatus', 'Hidden');
    metrics.setMetric('mapCollected', false);
    metrics.setObjective('Recover the missing map fragment.');
    let lives = LIVES;
    const showLives = () => metrics.setMetric('lives', '\u2665'.repeat(lives) + '\u2661'.repeat(LIVES - lives));
    showLives();
    let safeMs = 0;

    // Short HUD alert through the shared fault events
    let alertTimer = null;
    const showAlert = (faultId, message) => scene.emitGameEvent(GAME_EVENTS.FAULT_CREATED,
        { faultId, faultType: 'MISSION', message });
    const hideAlert = faultId => scene.emitGameEvent(GAME_EVENTS.FAULT_RESOLVED, { faultId });

    // Map fragment (placeholder art)
    const goal = scene.layer('Goal').objects[0];
    const goalTile = { x: goal.x / tile, y: goal.y / tile };
    const at = scene.toWorld(goalTile.x, goalTile.y);
    const fragment = scene.add.rectangle(at.x, at.y - 14, 20, 15, 0xf2d99a)
        .setStrokeStyle(2, 0x7a5520).setAngle(-12);
    fragment.setDepth(850_001).setScale(1.4);
    const glow = scene.add.circle(at.x, at.y - 16, 24, 0xffe08a, .35).setDepth(850_000);
    scene.tweens.add({ targets: glow, scale: 1.6, alpha: .1, duration: 900, yoyo: true, repeat: -1 });
    scene.tweens.add({ targets: fragment, y: at.y - 20, duration: 800, yoyo: true, repeat: -1 });
    const zone = scene.add.zone(at.x, at.y, 90, 60);
    scene.physics.add.existing(zone, true);
    const prompt = scene.add.text(at.x, at.y - 55, '', { fontSize: '14px', color: '#fff3c4', backgroundColor: '#000a' })
        .setOrigin(.5).setDepth(900_000);

    let over = false;
    let seenMs = 0;

    function finish(event, data) {
        over = true;
        scene.playerRuntime.pause();
        for (const { sprite } of guards) sprite.anims.pause();
        scene.emitGameEvent(event, data);
    }

    const interactions = createInteractionSystem({
        scene,
        player,
        inputSystem: scene.playerRuntime,
        collisionSystem: scene.playerRuntime,
        emitInteractionAvailable: payload => {
            scene.emitGameEvent(GAME_EVENTS.INTERACTION_AVAILABLE, payload);
            if (SHOW_PROMPT_IN_SCENE && prompt.active) prompt.setText(payload.prompt ?? '');
        }
    });
    interactions.register({
        id: 'fortress-map-fragment',
        target: zone,
        mode: 'MANUAL',
        prompt: 'Press E to take the map fragment',
        isAvailable: () => !over,
        onInteract: () => {
            fragment.setVisible(false);
            glow.setVisible(false);
            hideAlert('fortress-map');
            metrics.setMetric('mapCollected', true);
            finish(GAME_EVENTS.LEVEL_COMPLETED, { result: { metrics: { mapCollected: true } } });
        }
    });

    const onPause = () => interactions.pause();
    const onResume = () => interactions.resume();
    scene.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    scene.events.on(Phaser.Scenes.Events.RESUME, onResume);
    scene.registerCleanup(() => {
        scene.events.off(Phaser.Scenes.Events.PAUSE, onPause);
        scene.events.off(Phaser.Scenes.Events.RESUME, onResume);
    });

    function showDirection() {
        const angle = Math.atan2(at.y - player.body.center.y, at.x - player.body.center.x);
        metrics.setMetric('mapDirection', ARROWS[(Math.round(angle / (Math.PI / 4)) + 8) % 8]);
    }
    showDirection();

    function loseLife() {
        lives -= 1;
        seenMs = 0;
        showLives();
        scene.cameras.main.flash(300, 150, 20, 20);
        if (lives === 0) {
            finish(GAME_EVENTS.LEVEL_FAILED, { reason: 'PLAYER_DETECTED' });
            return;
        }
        safeMs = SAFE_MS;
        scene.tweens.add({ targets: player, alpha: .25, duration: 125, yoyo: true, repeat: SAFE_MS / 250 - 1 });
        alertTimer?.remove();
        hideAlert('fortress-life');
        showAlert('fortress-life', `You were spotted! Lives left: ${lives}`);
        alertTimer = scene.time.delayedCall(ALERT_MS, () => hideAlert('fortress-life'));
    }

    for (const guard of guards) drawGuard(guard, 'idle', false);

    return {
        start() {
            interactions.start();
            showAlert('fortress-map', 'Find the missing map fragment!');
        },

        update(delta) {
            if (over) return;
            interactions.update(delta);
            if (over) return;

            const feet = scene.toTile(player.body.center.x, player.body.center.y);
            cones.clear();
            let seen = false;
            for (const guard of guards) {
                moveGuard(guard, delta);
                const alert = safeMs === 0 && canSee(guard, feet, blockers);
                seen ||= alert;
                drawGuard(guard, 'walk', alert);
            }

            if (safeMs > 0) {
                safeMs = Math.max(0, safeMs - delta);
                if (safeMs === 0) player.setAlpha(1);
            }
            showDirection();
            seenMs = seen ? seenMs + delta : 0;
            const nearby = guards.some(g => Math.hypot(g.x - feet.x, g.y - feet.y) < VIEW_RANGE + 1);
            metrics.setMetric('detectionStatus', seen ? '👁 SPOTTED!' : nearby ? '⚠ Careful' : '✓ Hidden');
            if (seenMs >= DETECT_MS) loseLife();
        }
    };
}