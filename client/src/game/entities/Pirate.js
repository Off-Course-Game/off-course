
const PIRATE_SCALE = 0.4;

export function createPirate(scene, x, y) {
    const pirate = scene.physics.add.sprite(
        x,
        y,
        "pirate-idle",
        "idle_S_00"
    );

    pirate.setScale(PIRATE_SCALE);

    pirate.setOrigin(0.5, 0.8359);

    pirate.body.setSize(56, 28, false);

    pirate.body.setOffset(
        128 - 28,
        256 * 0.8359 - 14
    );

    pirate.setCollideWorldBounds(true);

    pirate.setDepth(y);

    pirate.play("pirate-idle-S");

    pirate.anims.pause();

    return pirate;
}
