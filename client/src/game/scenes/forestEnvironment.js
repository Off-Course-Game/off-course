import map from "../config/forestMap.json";

export const CAVE_MAP = map;

const ASSET_ROOT = "public/assets/maps/cave/mountain";

function textureKey(asset) {
    return `cave-v8-${asset}`;
}

export function loadForestAssets(scene) {
    for (const [asset, fileName] of Object.entries(CAVE_MAP.assets)) {
        const key = textureKey(asset);

        if (!scene.textures.exists(key)) {
            scene.load.image(key, `${ASSET_ROOT}/${fileName}`);
        }
    }
}

function createImage(scene, placement, depth) {
    const [asset, x, y, width, height] = placement;

    return scene.add.image(x, y, textureKey(asset))
        .setOrigin(0, 0)
        .setDisplaySize(width, height)
        .setDepth(depth);
}

function createGateInscription(scene, decorSprites) {
    const index = CAVE_MAP.decor.findIndex(
        ([asset]) => asset === "arch"
    );

    if (index === -1) return;

    const [, x, y, width, height] = CAVE_MAP.decor[index];

    const arch = decorSprites[index];

    const centerX = x + width / 2;
    const centerY = y + height * (172 / 496);

    const signWidth = width * (460 / 600);
    const signHeight = height * (72 / 496);

    scene.add.rectangle(
        centerX,
        centerY,
        signWidth,
        signHeight,
        0x252a23
    ).setDepth(arch.depth + 0.000001);

    scene.add.text(
        centerX,
        centerY,
        CAVE_MAP.anchors.gate.inscription,
        {
            fontFamily: "Georgia",
            fontSize: `${Math.round(width * 0.039)}px`,
            color: "#f1d991",
            align: "center",
            wordWrap: {
                width: signWidth - 6
            }
        }
    )
        .setOrigin(0.5)
        .setDepth(arch.depth + 0.000002);
}

export function createForestArt(scene) {
    for (const placement of CAVE_MAP.ground) {
        createImage(scene, placement, -10000);
    }

    const { gate } = CAVE_MAP.anchors;

    const gatewayParts = new Set([
        "arch",
        "vines",
        "torch",
        "gate0",
        "gate1",
        "ember"
    ]);

    const decorSprites = CAVE_MAP.decor.map((placement, index) => {
        const [asset, x, y, width, height] = placement;
        const bottom = y + height;

        const isGatewayPart =
            gatewayParts.has(asset) &&
            Math.abs(x + width / 2 - gate.x) < 240 &&
            Math.abs(bottom - gate.y) < 60;

        const depth = isGatewayPart
            ? gate.y + 0.1
            : bottom;

        return createImage(scene, placement, depth + index * 0.00001);
    });

    for (const placement of CAVE_MAP.mist) {
        createImage(scene, placement, 10000);
    }
    createGateInscription(scene, decorSprites);
    return decorSprites;
}