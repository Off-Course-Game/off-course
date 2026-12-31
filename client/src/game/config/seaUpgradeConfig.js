// Level 3 upgrade tuning. All positions are world pixels, all times are seconds of RUNNING gameplay.
export const UPGRADE = Object.freeze({
    // Full sails (Shift)
    boostSpeed: 1.42, boostAccel: 1.7, windDrain: .40, windRegen: .17, windMinStart: .15,
    bailSpeed: .72,
    // Bounce after a crash, so the ship never gets glued to an obstacle
    knockSpeed: 230, knockSeconds: .38,
    crateHeal: 10, lootHeal: 20, crateRadius: 34,

    reefDamage: 4, reefRadius: 30, reefRest: 1.6,
    reefs: Object.freeze([[360, 19860], [840, 19560], [300, 19060], [660, 18760], [250, 18440], [720, 18440],
        [670, 18150], [230, 17510], [830, 17190], [500, 16880]]),

    mineDamage: 9, mineRadius: 22, mineSway: 70, mineRate: .85,
    mines: Object.freeze([[420, 16240], [760, 15900], [300, 15620], [620, 14520], [300, 14140], [840, 14140],
        [620, 13780], [380, 13410], [780, 13060],
        // Between the pirate and the bridge: two guards around every gate key, plus a few drifters.
        [340, 4900], [200, 4420], [640, 4150], [820, 3720], [960, 3260], [500, 2750], [780, 2300], [370, 2160], [240, 1700],
        // Guards along both banks, so hugging the side of the sea is not a safe way through.
        [1085, 15450], [70, 14800], [1085, 13100], [75, 11900], [1080, 11100], [80, 10300], [1085, 9500], [70, 8600],
        [1080, 7900], [75, 7000], [1085, 6200], [80, 5550], [1080, 4650], [70, 4050], [1085, 3950], [75, 3400],
        [1080, 2050], [80, 1650], [1080, 1250],
        [945, 14450], [940, 11400], [950, 9000], [935, 5900], [945, 1900]]),

    // Golden keys between the pirate and the bridge. In the harbor trial the gate needs all of them.
    keys: Object.freeze([[200, 4680], [950, 3500], [230, 1940]]),
    keyRadius: 34, keyHeal: 8,

    waveFirst: 2.5, wavePeriod: 6.5, waveWarning: 2.0, waveDamage: 8, waveWater: 18, wavePush: 260,
    waveFacing: 45 * Math.PI / 180,
    waveOrder: Object.freeze(["north", "west", "north", "east", "west", "north", "east"]),

    boltFirst: 1.5, boltPeriod: 3.8, boltWarning: 1.3, boltRadius: 64, boltDamage: 4, boltLead: 1,

    fortRange: 540, fortPeriod: 3.3, fortWarning: 1.5, fortRadius: 70, fortDamage: 6, fortWater: 6,
    forts: Object.freeze([[46, 2900], [1106, 2500], [46, 2050], [1106, 1650], [46, 1300]]),
    safeHarborY: 1080,

    crates: Object.freeze([[900, 19560], [220, 18080], [930, 15380], [190, 13700], [850, 11600],
        [260, 8960], [860, 5400], [250, 2500], [850, 1380]])
});
