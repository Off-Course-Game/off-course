import { SEA } from "../../config/seaConfig.js";
import { createSeaShip } from "../../entities/SeaShip.js";
import { createTimingSystem } from "../timingSystem.js";
import { createProjectileSystem } from "../projectileSystem.js";
import { applyCannonHit, clamp, createShipState, trialPursuitSpeed, getCannonAim, wrapAngle } from "./seaRules.js";
export function createSeaCombat({ scene, ship, state, map, world, depth, collision, metrics, requireVictory = false }) {
    const enemy = createSeaShip(scene, map.enemy.x, map.enemy.y, "enemy", depth);
    const e = enemy.bodyObject, p = ship.bodyObject;
    e.body.setImmovable(true);
    const enemyCollider = collision.registerObstacle(e);
    const timing = createTimingSystem();
    let projectiles = createProjectileSystem({ scene });
    const enemyState = createShipState(SEA.enemyIntegrity);
    let heading = Math.PI / 2, reload = 0, enemyReload = SEA.enemyInitialReload;
    let notice = "", noticeTime = 0, flash = 0, enemyFlash = 0, sinking = 0, removed = false, inCombat = false;
    const impacts = [];
    let hitNoticeTime = 0, hitNotice = "";
    const visuals = scene.add.graphics().setDepth(85001);
    const bar = scene.add.graphics().setScrollFactor(0).setDepth(100002);
    const label = scene.add.text(scene.scale.width / 2, 61, "", { fontSize: "15px", color: "#f7e5b8", backgroundColor: "#183142", padding: { x: 6, y: 4 } }).setOrigin(.5).setScrollFactor(0).setDepth(100003);
    // Separate world-space hit feedback, so reload and incoming damage messages cannot erase it.
    const hitLabel = scene.add.text(e.x, e.y - 105, "", { fontSize: "20px", fontStyle: "bold", color: "#fff0af", stroke: "#26353a", strokeThickness: 4, backgroundColor: "#183142", padding: { x: 8, y: 5 } }).setOrigin(.5).setDepth(100004).setVisible(false);
    enemy.render(heading, enemyState.integrity);
    function message(text) { notice = text; noticeTime = 2; }
    function obstacles() { return world.obstacles.map(o => o.target); }
    function impact(x, y) { impacts.push({ x, y, life: .42 }); }
    function aimFor(origin, accuracy) {
        const speed = SEA.projectileSpeed * (.85 + .15 * clamp(accuracy, 0, 1));
        const target = enemyState.destroyed ? null : { x: e.x, y: e.y, vx: e.body.velocity.x, vy: e.body.velocity.y };
        return { ...getCannonAim(origin, state.heading, target, speed), speed };
    }
    function fire(result) {
        timing.reset(); reload = result.success ? SEA.cannonCooldown : SEA.cannonMissCooldown;
        if (!result.success) { message("Mistimed shot — try again"); return; }
        const origin = ship.muzzle(state.heading);
        const { angle, speed } = aimFor(origin, result.accuracy);
        flash = .18;
        projectiles.spawn({ ...origin, direction: { x: Math.cos(angle), y: Math.sin(angle) }, speed, radius: SEA.cannonHitRadius + SEA.cannonAccuracyRadius * result.accuracy, maxDistance: SEA.projectileRange, lifetimeMs: 1800,
            targets: () => [...obstacles(), ...(enemyState.destroyed ? [] : [e])], onHit: ({ target, x, y }) => {
                impact(x, y);
                if (target !== e) { message("Cannonball struck an obstacle"); return; }
                if (!applyCannonHit(enemyState, SEA.enemyCombatHits)) return;
                hitNotice = enemyState.destroyed ? `ENEMY SINKING! ${SEA.enemyCombatHits}/${SEA.enemyCombatHits}` : `HIT! ${enemyState.cannonHits}/${SEA.enemyCombatHits}`;
                hitNoticeTime = SEA.cannonHitNoticeSeconds;
                message(enemyState.destroyed ? "Enemy sinking — sail on" : `Enemy hit ${enemyState.cannonHits}/${SEA.enemyCombatHits}`);
            } });
        message("Cannon fired — keep steering");
    }
    function onFirePressed() {
        if (!inCombat || enemyState.destroyed || state.water > SEA.criticalWater || state.destroyed) return;
        if (timing.getState()) { timing.attempt(); return; }
        if (reload > 0) return;
        timing.start({ speed: SEA.cannonTimingSpeed, targetStart: SEA.cannonTimingStart, targetEnd: SEA.cannonTimingEnd, requiredHits: 1, onAttempt: fire, onComplete: result => message(result.accuracy > .8 ? "Perfect timing — cannon fired" : "Cannon fired — keep steering") });
        message("Press SPACE when the marker enters the gold zone");
    }
    function leaveCombat() {
        timing.reset(); projectiles.destroy(); projectiles = createProjectileSystem({ scene });
        impacts.length = 0; noticeTime = 0; flash = 0; enemyFlash = 0;
        hitNoticeTime = 0; hitLabel.setVisible(false);
        e.body.setVelocity(0, 0);
    }
    function update(dt, firePressed, region) {
        const active = region.index === 3 || (requireVictory && region.index === 4 && sinking < 1);
        if (!active && inCombat) leaveCombat();
        if (active && !inCombat) enemyReload = Math.max(enemyReload, SEA.enemyInitialReload);
        inCombat = active;
        reload = Math.max(0, reload - dt); enemyReload = Math.max(0, enemyReload - dt);
        flash = Math.max(0, flash - dt); enemyFlash = Math.max(0, enemyFlash - dt); noticeTime = Math.max(0, noticeTime - dt);
        hitNoticeTime = Math.max(0, hitNoticeTime - dt);
        if (state.water > SEA.criticalWater || state.destroyed) timing.reset();
        if (firePressed && active) onFirePressed();
        timing.update(dt);
        const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
        if (active && !enemyState.destroyed) {
            const aim = Math.atan2(dy, dx);
            heading = wrapAngle(heading + clamp(wrapAngle(aim - heading), -SEA.enemyTurnRate * dt, SEA.enemyTurnRate * dt));
            const speed = trialPursuitSpeed(dist, enemyState.integrity, requireVictory);
            const vx = Math.cos(heading) * speed, vy = Math.sin(heading) * speed;
            const combatRegion = map.regions?.[3] ?? region;
            const regionTop = requireVictory ? (map.bridge?.deck.y ?? combatRegion.y) + (map.bridge?.deck.height ?? 0) + 155 : combatRegion.y + 90;
            const regionBottom = combatRegion.y + combatRegion.height - 90;
            e.body.setVelocity(vx, (e.y <= regionTop && vy < 0) || (e.y >= regionBottom && vy > 0) ? 0 : vy);
            if (dist < SEA.enemyRange && enemyReload === 0 && Math.abs(wrapAngle(aim - heading)) < .17) {
                enemyReload = SEA.enemyCannonCooldown + enemyState.cannonHits * .3;
                enemyFlash = .18;
                projectiles.spawn({ ...enemy.muzzle(heading), direction: { x: Math.cos(heading), y: Math.sin(heading) }, speed: 430, maxDistance: 650, lifetimeMs: 1800,
                    targets: () => [...obstacles(), p], onHit: ({ target, x, y }) => {
                        impact(x, y);
                        if (target === p && applyCannonHit(state)) {
                            metrics.setMetric("shipIntegrity", state.integrity);
                            message(`Enemy cannon hit ${state.cannonHits}/${SEA.combatHits}`);
                            scene.cameras.main.shake(130, .002);
                        }
                    } });
            }
        } else e.body.setVelocity(0, 0);
        if (enemyState.destroyed) {
            if (!removed) { collision.unregisterObstacle(enemyCollider); removed = true; e.body.enable = false; }
            sinking = Math.min(1, sinking + dt / 2.6);
        }
        enemy.render(heading, enemyState.integrity, sinking * 100, state.time);
        if (enemyState.destroyed) { enemy.sprite.setAlpha(1 - sinking); }
        if (active) projectiles.update(dt);
        if (enemyState.destroyed) timing.reset();
        const t = timing.getState();
        const canAim = active && !enemyState.destroyed && !state.destroyed && state.water <= SEA.criticalWater;
        const preview = canAim ? aimFor(ship.muzzle(state.heading), t ? clamp(1 - Math.abs(t.position - (t.targetStart + t.targetEnd) / 2) / ((t.targetEnd - t.targetStart) / 2), 0, 1) : .5) : null;
        hitLabel.setVisible(active && hitNoticeTime > 0);
        if (active && hitNoticeTime > 0) {
            hitLabel.setText(hitNotice).setPosition(e.x, e.y - 105 - (1 - hitNoticeTime / SEA.cannonHitNoticeSeconds) * 18).setAlpha(Math.min(1, hitNoticeTime / .4));
        }
        metrics.setMetric("cannonStatus", !active || enemyState.destroyed ? "Standby" : state.destroyed || state.water > SEA.criticalWater ? "Unavailable" : t ? "Timing" : reload > 0 ? "Reloading" : "Ready");
        visuals.clear();
        for (let i = impacts.length - 1; i >= 0; i--) {
            const hit = impacts[i]; hit.life -= dt;
            if (hit.life <= 0) { impacts.splice(i, 1); continue; }
            const alpha = hit.life / .42;
            visuals.lineStyle(2, 0xc8e5e6, alpha).strokeCircle(hit.x, hit.y, 5 + (1 - alpha) * 30);
            visuals.fillStyle(0x44413c, alpha * .5).fillCircle(hit.x, hit.y - 10, 5 + (1 - alpha) * 12);
        }
        function drawCannon(vessel, angle, glow) {
            const m = vessel.muzzle(angle), bx = m.x - Math.cos(angle) * 17, by = m.y - Math.sin(angle) * 17;
            // Temporary small cannon overlay pending an approved directional gun asset.
            visuals.lineStyle(7, 0x302d29).lineBetween(bx, by, m.x, m.y);
            visuals.lineStyle(2, 0xc5af83).lineBetween(bx, by - 2, m.x, m.y - 2);
            if (glow > 0) {
                visuals.fillStyle(0xffd27a, glow / .18).fillCircle(m.x, m.y, 11);
                visuals.fillStyle(0x9caaa9, glow * 2).fillCircle(m.x + Math.cos(angle) * 14, m.y + Math.sin(angle) * 14, 16);
            }
            if (vessel === ship && preview && (t || reload === 0)) {
                const half = SEA.aimAssistAngle * Math.PI / 180;
                for (const edge of [angle - half, angle + half]) {
                    visuals.lineStyle(1, 0xffe0a0, .35).lineBetween(m.x, m.y, m.x + Math.cos(edge) * 150, m.y + Math.sin(edge) * 150);
                }
                const a = preview.angle;
                visuals.lineStyle(2, preview.assisted ? 0xa9e5a7 : 0xffe0a0, .8).lineBetween(m.x, m.y, m.x + Math.cos(a) * 170, m.y + Math.sin(a) * 170);
            }
        }
        drawCannon(ship, state.heading, flash);
        if (active && !enemyState.destroyed) {
            drawCannon(enemy, heading, enemyFlash);
            if (preview?.assisted && (t || reload === 0)) visuals.lineStyle(2, 0xa9e5a7, .65).strokeCircle(e.x, e.y, 65);
            const w = 60, x = e.x - w / 2, y = e.y - 78;
            visuals.fillStyle(0x142a32, .9).fillRoundedRect(x - 2, y - 2, w + 4, 8, 3);
            for (let i = 0; i < SEA.enemyCombatHits; i++) {
                const segment = w / SEA.enemyCombatHits;
                visuals.fillStyle(i < SEA.enemyCombatHits - enemyState.cannonHits ? 0xdb8a63 : 0x52606a).fillRect(x + i * segment, y, segment - 2, 4);
            }
        }
        bar.clear(); label.setText(t ? (preview?.assisted ? "SPACE — aim assisted · time your shot" : "SPACE — turn toward the pirate · time your shot") : "");
        if (t) {
            const x = scene.scale.width / 2 - 120, y = 81;
            bar.fillStyle(0x10202c, .95).fillRoundedRect(x - 4, y - 4, 248, 22, 4);
            bar.fillStyle(0x496376).fillRect(x, y, 240, 14);
            bar.fillStyle(0xe7bc68).fillRect(x + t.targetStart * 240, y, (t.targetEnd - t.targetStart) * 240, 14);
            bar.fillStyle(0xf9f3e7).fillRect(x + t.position * 240 - 2, y - 3, 4, 20);
        }
        return noticeTime > 0 ? notice : active && !enemyState.destroyed ? (preview?.assisted && reload === 0 ? "Target in range — SPACE to aim" : (requireVictory ? "Pirate ahead — defeat it to unlock harbor" : "Pirate ahead — evade or press SPACE to aim")) : "";
    }
    return { update, isEnemyDefeated: () => enemyState.destroyed && sinking >= 1,
        pause() { timing.pause(); projectiles.pause(); e.body.setVelocity(0, 0); },
        resume() { timing.resume(); projectiles.resume(); },
        destroy() { timing.destroy(); projectiles.destroy(); if (!removed) collision.unregisterObstacle(enemyCollider); enemy.destroy(); visuals.destroy(); bar.destroy(); label.destroy(); hitLabel.destroy(); } };
}
