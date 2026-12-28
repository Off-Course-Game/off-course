import { SEA } from "../../config/seaConfig.js";
import { UPGRADE } from "../../config/seaUpgradeConfig.js";
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const bearing = (x, y, target) => (Math.atan2(target.x - x, y - target.y) * 180 / Math.PI + 360) % 360;
export const frameIndex = heading => ((Math.round(heading / (Math.PI / 4)) % 8) + 8) % 8;
export const axisError = (heading, axis) => Math.acos(clamp(Math.abs(Math.cos(heading - axis)), 0, 1));
export function hullFootprint(heading, length = SEA.hullWidth, beam = SEA.hullHeight) {
    return {
        width: Math.abs(Math.cos(heading)) * length + Math.abs(Math.sin(heading)) * beam,
        height: Math.abs(Math.sin(heading)) * length + Math.abs(Math.cos(heading)) * beam
    };
}
export function createShipState(initial) {
    if (!Number.isFinite(initial) || initial <= 0 || initial > 100) throw new RangeError("Invalid ship integrity");
    return { integrity: initial, initial, water: 0, speed: 0, heading: -Math.PI / 2, destroyed: false, time: 0, hitAt: -Infinity, cannonHits: 0 };
}
export function damageShip(state, damage) {
    if (state.destroyed) return;
    state.integrity = clamp(state.integrity - Math.max(0, damage), 0, 100);
    if (state.integrity === 0) state.destroyed = true;
}
// Player: five actual impacts. Enemy: three when the combat caller supplies its limit.
// Environmental damage may still destroy a weakened hull earlier.
export function applyCannonHit(state, hitsToSink = SEA.combatHits) {
    if (!Number.isInteger(hitsToSink) || hitsToSink <= 0) throw new RangeError("Invalid cannon hit limit");
    if (state.destroyed) return false;
    state.cannonHits += 1;
    const remaining = hitsToSink - state.cannonHits + 1;
    damageShip(state, remaining <= 1 ? state.integrity : state.integrity / remaining);
    return true;
}
export function waterSpeedFactor(water) {
    return water > 80 ? 0 : water > 60 ? .48 : water > 30 ? .75 : 1;
}
export function speedFactor(s) {
    if (s.destroyed) return 0;
    // A weak starting hull must still be steerable. Flooding is the main speed penalty.
    const integrityFactor = .82 + .18 * (s.integrity / 100);
    return integrityFactor * waterSpeedFactor(s.water);
}
export function stepSurvival(s, dt, { bail = false, waterIn = 0, regionIndex = -1 } = {}) {
    if (s.destroyed) return;
    s.time += dt;
    const baseWear = Math.min(SEA.wearPerSecond, s.initial * .25 / SEA.expectedPassageSeconds);
    const wear = baseWear * (regionIndex === 1 ? SEA.trafficWearMultiplier : 1);
    s.water = clamp(s.water + (Math.max(0, waterIn) - (bail ? SEA.bailRate : 0)) * dt, 0, 100);
    if (s.water >= 100) { s.integrity = 0; s.speed = 0; s.destroyed = true; return; }
    damageShip(s, wear * dt);
}
export function stepSteering(s, input, dt) {
    if (s.destroyed) {
        s.speed = 0;
        return { x: 0, y: 0 };
    }

    // Bailing takes hands off the sails.
    const factor = speedFactor(s) * (input.bail ? UPGRADE.bailSpeed : 1);
    const boost = input.boost && input.y < 0 ? UPGRADE.boostSpeed : 1;

    if (factor === 0) {
        s.speed = 0;
        s.heading = wrapAngle(
            s.heading + SEA.floodedSpinRate * dt
        );
        return { x: 0, y: 0 };
    }

    const turn = SEA.turnRate *
        (1 - .19 * Math.abs(s.speed) / SEA.maxSpeed);

    s.heading = wrapAngle(
        s.heading + input.x * turn * dt
    );

    if (input.y < 0) {
        if (s.speed < 0) {
            s.speed = Math.min(
                0,
                s.speed + SEA.braking * dt
            );
        } else {
            s.speed += SEA.acceleration * (boost > 1 ? UPGRADE.boostAccel : 1) * dt;
        }
    } else if (input.y > 0) {
        if (s.speed > 0) {
            s.speed = Math.max(
                0,
                s.speed - SEA.braking * dt
            );
        } else {
            s.speed -= SEA.reverseAcceleration * dt;
        }
    } else {
        if (s.speed > 0) {
            s.speed = Math.max(
                0,
                s.speed - SEA.drag * dt
            );
        } else {
            s.speed = Math.min(
                0,
                s.speed + SEA.drag * dt
            );
        }
    }

    const top = SEA.maxSpeed * factor * boost;
    // Momentum from full sails fades out instead of stopping dead.
    if (s.speed > top) s.speed = Math.max(top, Math.min(s.speed, SEA.maxSpeed * UPGRADE.boostSpeed) - SEA.braking * dt);
    s.speed = Math.max(s.speed, -SEA.reverseMaxSpeed * factor);

    return {
        x: Math.cos(s.heading) * s.speed,
        y: Math.sin(s.heading) * s.speed
    };
}
export function dockingStatus(s, p, dock) {
    const { width, height } = hullFootprint(s.heading);
    const margin = SEA.dockingMargin;
    if (s.destroyed || s.water > SEA.criticalWater) return "Critical ship condition";
    if (p.x - width / 2 < dock.x + margin || p.x + width / 2 > dock.x + dock.width - margin || p.y - height / 2 < dock.y + margin || p.y + height / 2 > dock.y + dock.height - margin) return "Enter the marked berth";
    if (axisError(s.heading, dock.axis) > SEA.dockingAngle * Math.PI / 180) return "Align parallel to the dock";
    if (Math.hypot(p.vx ?? 0, p.vy ?? 0) > SEA.dockingSpeed || Math.abs(s.speed) > SEA.dockingSpeed) return "Reduce speed";
    return "Ready";
}
// Ping-pong traffic follows an authored segment, never chases or attacks.
export function trafficPose(route, t) {
    const dx = route.endX - route.x, dy = route.endY - route.y;
    const length = Math.hypot(dx, dy);
    if (!(length > 0)) throw new RangeError("Traffic route must have length");
    const phase = ((t * route.speed / length + route.phase * 2) % 2 + 2) % 2;
    const f = phase <= 1 ? phase : 2 - phase;
    return { x: route.x + dx * f, y: route.y + dy * f, heading: wrapAngle(Math.atan2(dy, dx) + (phase < 1 ? 0 : Math.PI)) };
}

// C06: pursue a distant vessel faster, but keep the tested close-range combat pace.
// Injured pirates still slow down; no change to cannon damage, timing or aiming.
export function enemyPursuitSpeed(distance, integrity) {
    if (distance <= 225) return 0;
    const boost = clamp((distance - SEA.enemyPursuitStart) / (SEA.enemyPursuitFull - SEA.enemyPursuitStart), 0, 1);
    return (SEA.enemySpeed + (SEA.enemyPursuitSpeed - SEA.enemySpeed) * boost) * (.60 + .40 * clamp(integrity, 0, 100) / 100);
}

// Only the experimental mandatory-combat route gets a distant catch-up boost.
// The already-playtested firing distance, timing and close combat stay unchanged.
export function trialPursuitSpeed(distance, integrity, enabled) {
    const base = enemyPursuitSpeed(distance, integrity);
    if (!enabled) return base;
    const { catchupStart, catchupFull, catchupBoost } = SEA.harborTrial;
    return base + catchupBoost * clamp((distance - catchupStart) / (catchupFull - catchupStart), 0, 1)
        * (.60 + .40 * clamp(integrity, 0, 100) / 100);
}

// Local C06 aim assistance only: choose the launch direction once, never home
// after launch. Shared Projectile System still resolves the first physical hit.
export function getCannonAim(origin, heading, target, speed) {
    const manual = { angle: heading, assisted: false };
    if (!target || ![origin.x, origin.y, heading, target.x, target.y, speed].every(Number.isFinite) || speed <= 0) return manual;
    const dx = target.x - origin.x, dy = target.y - origin.y;
    const distance = Math.hypot(dx, dy);
    const cone = SEA.aimAssistAngle * Math.PI / 180;
    if (distance < 1 || distance > SEA.aimAssistRange || Math.abs(wrapAngle(Math.atan2(dy, dx) - heading)) > cone) return manual;
    const vx = target.vx ?? 0, vy = target.vy ?? 0;
    if (![vx, vy].every(Number.isFinite)) return manual;
    const a = speed * speed - vx * vx - vy * vy;
    if (a <= 0) return manual;
    const dot = dx * vx + dy * vy;
    const time = (dot + Math.sqrt(dot * dot + a * distance * distance)) / a;
    const angle = Math.atan2(dy + vy * time, dx + vx * time);
    if (speed * time > SEA.projectileRange || time > 1.8 || Math.abs(wrapAngle(angle - heading)) > cone) return manual;
    return { angle, assisted: true };
}
