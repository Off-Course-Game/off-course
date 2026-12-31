
const PIRATE_ASSET_PATH = "/assets/sprites/enemies/pirate";

const PIRATE_ASSETS = {
    idle: {
        image: "pirate-gunner-256px-sheet.png",
        atlas: "pirate-gunner-256px.json",
        frameRate: 4
    },
    walk: {
        image: "pirate-gunner-256px-sheet-walk.png",
        atlas: "pirate-gunner-256px-walk.json",
        frameRate: 15
    },
    run: {
        image: "pirate-gunner-256px-sheet-run.png",
        atlas: "pirate-gunner-256px-run.json",
        frameRate: 23
    }
};

const DIRECTIONS = [
    "N", "NE", "E", "SE",
    "S", "SW", "W", "NW"
];

export function loadPirateAssets(scene) {
    for (const [action, asset] of Object.entries(PIRATE_ASSETS)) {
        const textureKey = `pirate-${action}`;

        if (scene.textures.exists(textureKey)) {
            continue;
        }

        scene.load.atlas(
            textureKey,
            `${PIRATE_ASSET_PATH}/${asset.image}`,
            `${PIRATE_ASSET_PATH}/${asset.atlas}`
        );
    }
}

export function createPirateAnimations(scene) {
    for (const [action, asset] of Object.entries(PIRATE_ASSETS)) {
        const textureKey = `pirate-${action}`;

        const frameNames = scene.textures
            .get(textureKey)
            .getFrameNames();

        for (const direction of DIRECTIONS) {
            const animationKey = `pirate-${action}-${direction}`;

            if (scene.anims.exists(animationKey)) {
                continue;
            }

            const frames = frameNames
                .filter(name =>
                    name.startsWith(`${action}_${direction}_`)
                )
                .sort();

            if (frames.length === 0) {
                throw new Error(
                    `Missing pirate animation: ${animationKey}`
                );
            }

            scene.anims.create({
                key: animationKey,
                frames: frames.map(name => ({
                    key: textureKey,
                    frame: name
                })),
                frameRate: asset.frameRate,
                repeat: -1
            });
        }
    }
}
