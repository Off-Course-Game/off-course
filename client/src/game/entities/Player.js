
const BODY_WIDTH = 56;
const BODY_HEIGHT = 28;

const DIRECTION_OFFSETS = {
    S:  { x: 21,  y: 1 },
    SW: { x: 10,  y: 12 },
    W:  { x: -5,  y: 12 },
    NW: { x: -20, y: 9 },
    N:  { x: -23, y: -3 },
    NE: { x: -11, y: -7 },
    E:  { x: 3,   y: -9 },
    SE: { x: 18,  y: -3 }
};

export function createPlayer(scene, x, y, scale = 1) {
    const player = scene.physics.add.sprite(
        x,
        y,
        "player-idle",
        "idle_S_00"
    );

    player.setScale(scale);


    player.body.setSize(BODY_WIDTH, BODY_HEIGHT, false);

    function alignPlayer() {

        const direction = player.frame.name.split("_")[1];
        const offset = DIRECTION_OFFSETS[direction];

        if (!offset) return;

        const anchorX =
            Math.round(player.frame.pivotX * player.width) + offset.x;

        const anchorY =
            Math.round(player.frame.pivotY * player.height) + offset.y;

        player.setOrigin(
            anchorX / player.width,
            anchorY / player.height
        );

        player.body.setOffset(
            anchorX - BODY_WIDTH / 2,
            anchorY - BODY_HEIGHT / 2
        );
    }

    player.on("animationstart", alignPlayer);
    player.on("animationupdate", alignPlayer);

    alignPlayer();

    player.setCollideWorldBounds(true);

    return player;
}
