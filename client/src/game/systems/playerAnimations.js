
const FRAME_RATES = {
    idle: 12,
    walk: 12,
    run: 16
};

const DIRECTIONS = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW"
];

export function createPlayerAnimations(scene) {
    for (const [action, frameRate] of Object.entries(FRAME_RATES)) {

        const textureKey = `player-${action}`;

        const frameNames = scene.textures
            .get(textureKey)
            .getFrameNames();

        for (const direction of DIRECTIONS) {

            const animationKey = `player-${action}-${direction}`;

            const frames = frameNames
                .filter(name => name.startsWith(`${action}_${direction}_`))
                .sort();

            if (frames.length === 0) {
                continue;
            }

            if (scene.anims.exists(animationKey)) {
                continue;
            }

            scene.anims.create({
                key: animationKey,
                frames: frames.map(name => ({
                    key: textureKey,
                    frame: name
                })),
                frameRate: frameRate,
                repeat: -1
            });
        }
    }
}
