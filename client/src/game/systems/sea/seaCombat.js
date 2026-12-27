import { SEA } from "../../config/seaConfig.js";
import { createSeaShip } from "../../entities/SeaShip.js";
import { createTimingSystem } from "../timingSystem.js";
import { createProjectileSystem } from "../projectileSystem.js";
import { applyCannonHit, clamp, createShipState, trialPursuitSpeed, getCannonAim, wrapAngle } from "./seaRules.js";
const VOLLEY_WARNING = .7;
const VOLLEYS = [[0], [-.09, .09], [-.24, 0, .24]];
export function createSeaCombat({ scene, ship, state, map, world, depth, collision, metrics, requireVictory = false, fleet = [], onSunk, onShot, onHit }) {
    const p = ship.bodyObject;
    // The map's pirate comes first; extra spawn points add more ships to the ambush.
    const foes = [map.enemy, ...fleet.map(([x, y]) => ({ x, y }))].map(spawn => {
        const vessel = createSeaShip(scene, spawn.x, spawn.y, "enemy", depth), e = vessel.bodyObject;
        e.body.setImmovable(true);
        const foe = { vessel, e, spawn, state: createShipState(SEA.enemyIntegrity), heading: Math.PI / 2,
            reload: SEA.enemyInitialReload, flash: 0, sinking: 0, removed: false, awake: false, charge: null,
            collider: collision.registerObstacle(e) };
        vessel.render(foe.heading, foe.state.integrity);
        return foe;
    });
    const needed = Math.min(SEA.enemiesRequired, foes.length);
    const timing = createTimingSystem();
    let projectiles = createProjectileSystem({ scene });
    let reload = 0, fleetReload = 0;
    let notice = "", noticeTime = 0, flash = 0, inCombat = false;
    const impacts = [];
    let hitNoticeTime = 0, hitNotice = "", hitFoe = foes[0];
    const visuals = scene.add.graphics().setDepth(85001);
    const bar = scene.add.graphics().setScrollFactor(0).setDepth(100002);
    const label = scene.add.text(scene.scale.width / 2, 61, "", { fontSize: "15px", color: "#f7e5b8", backgroundColor: "#183142", padding: { x: 6, y: 4 } }).setOrigin(.5).setScrollFactor(0).setDepth(100003);
    const score = scene.add.text(scene.scale.width - 14, 58, "", { fontFamily: "Georgia, serif", fontSize: "17px", fontStyle: "bold", color: "#ffd9a8", backgroundColor: "#183142", padding: { x: 10, y: 6 } }).setOrigin(1, .5).setScrollFactor(0).setDepth(100003).setVisible(false);
    // Separate world-space hit feedback, so reload and incoming damage messages cannot erase it.
    const hitLabel = scene.add.text(foes[0].e.x, foes[0].e.y - 105, "", { fontSize: "20px", fontStyle: "bold", color: "#fff0af", stroke: "#26353a", strokeThickness: 4, backgroundColor: "#183142", padding: { x: 8, y: 5 } }).setOrigin(.5).setDepth(100004).setVisible(false);
    function message(text) { notice = text; noticeTime = 2; }
    function obstacles() { return world.obstacles.map(o => o.target); }
    function impact(x, y) { impacts.push({ x, y, life: .42 }); }
    const alive = () => foes.filter(f => !f.state.destroyed);
    const sunkCount = () => foes.filter(f => f.state.destroyed).length;
    // Aim assistance picks the closest pirate inside the cone in front of the bow.
    function aimFor(origin, accuracy) {
        const speed = SEA.projectileSpeed * (.85 + .15 * clamp(accuracy, 0, 1));
        let best = { ...getCannonAim(origin, state.heading, null, speed), speed, foe: null }, near = Infinity;
        for (const foe of alive()) {
            const e = foe.e, distance = Math.hypot(e.x - origin.x, e.y - origin.y);
            const aim = getCannonAim(origin, state.heading, { x: e.x, y: e.y, vx: e.body.velocity.x, vy: e.body.velocity.y }, speed);
            if (aim.assisted && distance < near) { near = distance; best = { ...aim, speed, foe }; }
        }
        return best;
    }
    function struckEnemy(foe) {
        if (!applyCannonHit(foe.state, SEA.enemyCombatHits)) return;
        onHit?.();
        hitFoe = foe;
        hitNotice = foe.state.destroyed ? `ENEMY SINKING! ${SEA.enemyCombatHits}/${SEA.enemyCombatHits}` : `HIT! ${foe.state.cannonHits}/${SEA.enemyCombatHits}`;
        hitNoticeTime = SEA.cannonHitNoticeSeconds;
        message(foe.state.destroyed ? "Enemy sinking — sail on" : `Enemy hit ${foe.state.cannonHits}/${SEA.enemyCombatHits}`);
    }
    function fire(result) {
        timing.reset(); reload = result.success ? SEA.cannonCooldown : SEA.cannonMissCooldown;
        if (!result.success) { message("Mistimed shot — try again"); return; }
        const origin = ship.muzzle(state.heading);
        const { angle, speed } = aimFor(origin, result.accuracy);
        flash = .18; onShot?.();
        projectiles.spawn({ ...origin, direction: { x: Math.cos(angle), y: Math.sin(angle) }, speed, radius: SEA.cannonHitRadius + SEA.cannonAccuracyRadius * result.accuracy, maxDistance: SEA.projectileRange, lifetimeMs: 1800,
            targets: () => [...obstacles(), ...alive().map(f => f.e)], onHit: ({ target, x, y }) => {
                impact(x, y);
                const foe = foes.find(f => f.e === target);
                if (!foe) { message("Cannonball struck an obstacle"); return; }
                struckEnemy(foe);
            } });
        message("Cannon fired — keep steering");
    }
    function onFirePressed() {
        if (!inCombat || !alive().length || state.water > SEA.criticalWater || state.destroyed) return;
        if (timing.getState()) { timing.attempt(); return; }
        if (reload > 0) return;
        timing.start({ speed: SEA.cannonTimingSpeed, targetStart: SEA.cannonTimingStart, targetEnd: SEA.cannonTimingEnd, requiredHits: 1, onAttempt: fire, onComplete: result => message(result.accuracy > .8 ? "Perfect timing — cannon fired" : "Cannon fired — keep steering") });
        message("Press SPACE when the marker enters the gold zone");
    }
    function leaveCombat() {
        timing.reset(); projectiles.destroy(); projectiles = createProjectileSystem({ scene });
        impacts.length = 0; noticeTime = 0; flash = 0;
        hitNoticeTime = 0; hitLabel.setVisible(false);
        for (const foe of foes) { foe.charge = null; foe.flash = 0; foe.e.body.setVelocity(0, 0); }
    }
    function fireVolley(foe, angles) {
        foe.flash = .18; onShot?.();
        let struck = false; // one volley can only cost one hit
        for (const angle of angles) {
            projectiles.spawn({ ...foe.vessel.muzzle(angle), direction: { x: Math.cos(angle), y: Math.sin(angle) }, speed: 430, maxDistance: 650, lifetimeMs: 1800,
                targets: () => [...obstacles(), p], onHit: ({ target, x, y }) => {
                    impact(x, y);
                    if (target !== p || struck) return;
                    struck = true;
                    if (applyCannonHit(state)) {
                        metrics.setMetric("shipIntegrity", state.integrity);
                        message(`Enemy cannon hit ${state.cannonHits}/${SEA.combatHits}`);
                        scene.cameras.main.shake(130, .002); onHit?.();
                    }
                } });
        }
    }
    function sail(foe, dt, region) {
        const e = foe.e;
        // A waiting pirate holds its station until the player comes close enough.
        if (!foe.awake && p.y < foe.spawn.y + SEA.enemyWakeDistance) foe.awake = true;
        if (!foe.awake) { e.body.setVelocity(0, 0); return; }
        const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
        const aim = Math.atan2(dy, dx);
        foe.heading = wrapAngle(foe.heading + clamp(wrapAngle(aim - foe.heading), -SEA.enemyTurnRate * dt, SEA.enemyTurnRate * dt));
        const speed = trialPursuitSpeed(dist, foe.state.integrity, requireVictory);
        let vx = Math.cos(foe.heading) * speed, vy = Math.sin(foe.heading) * speed;
        for (const other of alive()) {
            const gx = e.x - other.e.x, gy = e.y - other.e.y, gap = Math.hypot(gx, gy);
            if (other !== foe && gap < SEA.enemySpacing) { vx += (gx / (gap || 1) || 1) * 90; vy += gy / (gap || 1) * 90; }
        }
        const combatRegion = map.regions?.[3] ?? region;
        const regionTop = requireVictory ? (map.bridge?.deck.y ?? combatRegion.y) + (map.bridge?.deck.height ?? 0) + 155 : combatRegion.y + 90;
        const regionBottom = combatRegion.y + combatRegion.height - 90;
        e.body.setVelocity(vx, (e.y <= regionTop && vy < 0) || (e.y >= regionBottom && vy > 0) ? 0 : vy);
        if (!foe.charge && fleetReload === 0 && dist < SEA.enemyRange && foe.reload === 0 && Math.abs(wrapAngle(aim - foe.heading)) < .17) {
            const wounds = foe.state.cannonHits;
            foe.charge = { left: VOLLEY_WARNING, angles: VOLLEYS[Math.min(wounds, VOLLEYS.length - 1)].map(offset => foe.heading + offset) };
            // Pirates take turns, so two volleys never leave at the same moment.
            fleetReload = VOLLEY_WARNING + SEA.fleetFireGap;
        }
        if (foe.charge) {
            foe.charge.left -= dt;
            if (foe.charge.left <= 0) {
                fireVolley(foe, foe.charge.angles);
                foe.reload = SEA.enemyCannonCooldown - foe.state.cannonHits * .35;
                foe.charge = null;
            }
        }
    }
    function update(dt, firePressed, region) {
        const active = region.index === 3 || (requireVictory && region.index === 4 && foes.some(f => f.sinking < 1));
        if (!active && inCombat) leaveCombat();
        if (active && !inCombat) for (const foe of foes) foe.reload = Math.max(foe.reload, SEA.enemyInitialReload);
        inCombat = active;
        reload = Math.max(0, reload - dt); fleetReload = Math.max(0, fleetReload - dt);
        flash = Math.max(0, flash - dt); noticeTime = Math.max(0, noticeTime - dt);
        hitNoticeTime = Math.max(0, hitNoticeTime - dt);
        for (const foe of foes) { foe.reload = Math.max(0, foe.reload - dt); foe.flash = Math.max(0, foe.flash - dt); }
        if (state.water > SEA.criticalWater || state.destroyed) timing.reset();
        if (firePressed && active) onFirePressed();
        timing.update(dt);
        for (const foe of foes) {
            if (active && !foe.state.destroyed) sail(foe, dt, region);
            else foe.e.body.setVelocity(0, 0);
            if (foe.state.destroyed) {
                if (!foe.removed) { collision.unregisterObstacle(foe.collider); foe.removed = true; foe.e.body.enable = false; foe.charge = null; onSunk?.(foe.e.x, foe.e.y, { sunk: sunkCount(), needed }); }
                foe.sinking = Math.min(1, foe.sinking + dt / 2.6);
            }
            foe.vessel.render(foe.heading, foe.state.integrity, foe.sinking * 100, state.time);
            if (foe.state.destroyed) foe.vessel.sprite.setAlpha(1 - foe.sinking);
        }
        if (active) projectiles.update(dt);
        const hunting = alive().length > 0;
        if (!hunting) timing.reset();
        const t = timing.getState();
        const canAim = active && hunting && !state.destroyed && state.water <= SEA.criticalWater;
        const preview = canAim ? aimFor(ship.muzzle(state.heading), t ? clamp(1 - Math.abs(t.position - (t.targetStart + t.targetEnd) / 2) / ((t.targetEnd - t.targetStart) / 2), 0, 1) : .5) : null;
        hitLabel.setVisible(active && hitNoticeTime > 0);
        if (active && hitNoticeTime > 0) {
            hitLabel.setText(hitNotice).setPosition(hitFoe.e.x, hitFoe.e.y - 105 - (1 - hitNoticeTime / SEA.cannonHitNoticeSeconds) * 18).setAlpha(Math.min(1, hitNoticeTime / .4));
        }
        metrics.setMetric("cannonStatus", !active || !hunting ? "Standby" : state.destroyed || state.water > SEA.criticalWater ? "Unavailable" : t ? "Timing" : reload > 0 ? "Reloading" : "Ready");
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
        if (active) for (const foe of alive()) {
            const { vessel, e, charge } = foe;
            drawCannon(vessel, foe.heading, foe.flash);
            if (charge) {
                const m = vessel.muzzle(foe.heading), alpha = .35 + .55 * (1 - charge.left / VOLLEY_WARNING);
                for (const angle of charge.angles) visuals.lineStyle(3, 0xff6a50, alpha).lineBetween(m.x, m.y, m.x + Math.cos(angle) * 420, m.y + Math.sin(angle) * 420);
            }
            if (preview?.foe === foe && (t || reload === 0)) visuals.lineStyle(2, 0xa9e5a7, .65).strokeCircle(e.x, e.y, 65);
            const w = 60, x = e.x - w / 2, y = e.y - 78;
            visuals.fillStyle(0x142a32, .9).fillRoundedRect(x - 2, y - 2, w + 4, 8, 3);
            for (let i = 0; i < SEA.enemyCombatHits; i++) {
                const segment = w / SEA.enemyCombatHits;
                visuals.fillStyle(i < SEA.enemyCombatHits - foe.state.cannonHits ? 0xdb8a63 : 0x52606a).fillRect(x + i * segment, y, segment - 2, 4);
            }
        }
        bar.clear(); label.setText(t ? (preview?.assisted ? "SPACE — aim assisted · time your shot" : "SPACE — turn toward the pirate · time your shot") : "").setVisible(Boolean(t));
        const goal = requireVictory ? needed : foes.length;
        score.setVisible(foes.length > 1 && (active || sunkCount() > 0)).setText(`Pirate ships sunk  ${Math.min(sunkCount(), goal)}/${goal}`);
        // A red arrow at the screen edge finds the closest pirate that is out of sight.
        const view = scene.cameras.main.worldView;
        if (active && view?.width) {
            const hunters = alive().filter(f => f.awake).sort((a, b) => Math.hypot(a.e.x - p.x, a.e.y - p.y) - Math.hypot(b.e.x - p.x, b.e.y - p.y));
            const next = hunters[0]?.e, width = scene.scale.width, height = scene.scale.height - (scene.hudCovered ?? 0);
            if (next && (next.x < view.x || next.x > view.x + view.width || next.y < view.y || next.y > view.y + view.height)) {
                const a = Math.atan2(next.y - view.y - height / 2, next.x - view.x - width / 2);
                const x = width / 2 + Math.cos(a) * (width / 2 - 56), y = height / 2 + Math.sin(a) * (height / 2 - 56);
                const tip = (angle, r) => [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
                bar.fillStyle(0xe0503c).fillTriangle(...tip(a, 22), ...tip(a + 2.5, 15), ...tip(a - 2.5, 15));
            }
        }
        if (t) {
            const x = scene.scale.width / 2 - 120, y = 81;
            bar.fillStyle(0x10202c, .95).fillRoundedRect(x - 4, y - 4, 248, 22, 4);
            bar.fillStyle(0x496376).fillRect(x, y, 240, 14);
            bar.fillStyle(0xe7bc68).fillRect(x + t.targetStart * 240, y, (t.targetEnd - t.targetStart) * 240, 14);
            bar.fillStyle(0xf9f3e7).fillRect(x + t.position * 240 - 2, y - 3, 4, 20);
        }
        const hint = requireVictory && sunkCount() < needed ? `Pirates ahead — sink ${needed - sunkCount()} to unlock the harbor` : "Pirate ahead — evade or press SPACE to aim";
        return noticeTime > 0 ? notice : active && hunting ? (preview?.assisted && reload === 0 ? "Target in range — SPACE to aim" : hint) : "";
    }
    return { update, isEnemyDefeated: () => foes.filter(f => f.state.destroyed && f.sinking >= 1).length >= needed,
        progress: () => ({ sunk: sunkCount(), needed, total: foes.length }),
        // Once the voyage is over, aiming lines, the cannon gauge and the pirate arrow must not linger.
        hideGuides() { visuals.clear(); bar.clear(); label.setText(""); hitLabel.setVisible(false); },
        pause() { timing.pause(); projectiles.pause(); for (const foe of foes) foe.e.body.setVelocity(0, 0); },
        resume() { timing.resume(); projectiles.resume(); },
        destroy() {
            timing.destroy(); projectiles.destroy();
            for (const foe of foes) { if (!foe.removed) collision.unregisterObstacle(foe.collider); foe.vessel.destroy(); }
            visuals.destroy(); bar.destroy(); label.destroy(); score.destroy(); hitLabel.destroy();
        } };
}
