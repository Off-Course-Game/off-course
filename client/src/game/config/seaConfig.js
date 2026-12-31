// Level 3 gameplay parameters. No persisted fields or shared API changes.
export const SEA = Object.freeze({
    mapKey: "sea-map-v3", width: 1152, height: 20480,
    maxSpeed: 275,
    reverseMaxSpeed: 115,
    acceleration: 245,
    braking: 380,
    reverseAcceleration: 160,
    drag: 76,
    turnRate: 3.8, floodedSpinRate: 1.5, hullWidth: 110, hullHeight: 48,
    wearPerSecond: 0.065, expectedPassageSeconds: 264, trafficWearMultiplier: 1.45,
    contactCooldown: 1.05, bailRate: 37,
    criticalWater: 80, whirlPull: 140, whirlWater: 23,
    cannonCooldown: .95, cannonMissCooldown: .25, combatHits: 5, enemyCombatHits: 2, enemyIntegrity: 100,
    // Two more pirates wait further north. The harbor trial asks for any two of the three.
    enemyFleet: Object.freeze([Object.freeze([820, 5150]), Object.freeze([330, 3850])]), enemiesRequired: 2,
    enemyWakeDistance: 750, enemySpacing: 190, fleetFireGap: 1.3,
    aimAssistAngle: 45, aimAssistRange: 720,
    cannonTimingSpeed: .82, cannonTimingStart: .25, cannonTimingEnd: .88,
    cannonHitRadius: 20, cannonAccuracyRadius: 8, cannonHitNoticeSeconds: 2.6,
    projectileSpeed: 880, projectileRange: 780,
    enemySpeed: 135, enemyPursuitSpeed: 220, enemyPursuitStart: 350, enemyPursuitFull: 650, enemyTurnRate: 2.5, enemyRange: 580, enemyInitialReload: 2.0, enemyCannonCooldown: 3.4,
    harborTrial: Object.freeze({ catchupStart: 800, catchupFull: 1450, catchupBoost: 70, gateHeight: 42, gateOpenSeconds: .85, parachuteCount: 24, parachutePeriod: 9, parachuteDescent: 3.2, parachuteLanding: 2.8, parachuteRadius: 62, parachuteHitRadius: 30, parachuteDrop: 330, parachuteDamage: 10 }),
    dockingSpeed: 32, dockingAngle: 22, dockingMargin: 2,
    directionFrames: Object.freeze([8, 1, 2, 3, 4, 5, 6, 7])
});

// Approximate hull bounding rectangles and bow attachment points in the supplied 256x256 PNGs.
// Indexed by source frame (01..08); the sails and bowsprit are not solid collision geometry.
// Adjust after inspecting Phaser physics debug on the real renderer.
export const SEA_FRAME_GEOMETRY = Object.freeze({
    player: Object.freeze([
        [32, 65, 202, 217, 185, 195], [84, 55, 174, 219, 128, 211],
        [55, 65, 224, 217, 73, 195], [48, 121, 248, 197, 54, 154],
        [56, 61, 223, 204, 62, 74], [84, 53, 172, 226, 128, 60],
        [33, 61, 201, 204, 194, 74], [8, 121, 208, 197, 202, 154]
    ]),
    enemy: Object.freeze([
        [34, 62, 190, 204, 179, 188], [87, 50, 170, 208, 128, 198],
        [65, 62, 222, 204, 77, 188], [63, 120, 248, 195, 70, 150],
        [68, 66, 222, 206, 77, 80], [88, 58, 169, 225, 128, 66],
        [34, 66, 190, 206, 179, 80], [8, 120, 193, 195, 186, 150]
    ])
});
