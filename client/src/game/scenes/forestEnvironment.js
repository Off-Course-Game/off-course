import map from "../config/forestMap.json";

export const CAVE_MAP = map;

const ASSET_ROOT =
    `${import.meta.env.BASE_URL}assets/maps/cave/mountain`;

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

const OCCLUSION_ALPHA = 0.6;
const FADE_DURATION = 150;
const OCCLUSION_CHECK_INTERVAL = 80;

export function createForestOcclusion(
    scene,
    player,
    decorSprites
) {
    const candidates = decorSprites.filter((sprite, index) => {
        const [asset] = CAVE_MAP.decor[index];

        return /^(trees|rock|boulder|wall|caveRubble|shed|tent|menhir)/.test(asset);
    });

    const fading = new Map();

    let targets = new Set();
    let elapsed = OCCLUSION_CHECK_INTERVAL;

    function coversPoint(sprite, point) {
        const localX = point.x - sprite.x;
        const localY = point.y - sprite.y;

        if (
            localX < 0 ||
            localY < 0 ||
            localX >= sprite.displayWidth ||
            localY >= sprite.displayHeight
        ) {
            return false;
        }

        const textureX = Math.floor(
            localX * sprite.width / sprite.displayWidth
        );

        const textureY = Math.floor(
            localY * sprite.height / sprite.displayHeight
        );

        const alpha = scene.textures.getPixelAlpha(
            textureX,
            textureY,
            sprite.texture.key,
            sprite.frame.name
        );

        return alpha !== null && alpha >= 200;
    }

    function findOccludingObjects() {
        if (!player.body) return new Set();

        const x = player.body.center.x;
        const y = player.body.bottom;

        const points = [
            { x, y: y - 60 },
            { x: x - 5, y: y - 35 },
            { x, y: y - 35 },
            { x: x + 5, y: y - 35 },
            { x, y: y - 10 }
        ];

        const covered = points.map(() => false);
        const occluders = new Set();

        for (const sprite of candidates) {
            if (
                !sprite.visible ||
                sprite.depth <= player.depth
            ) {
                continue;
            }

            points.forEach((point, index) => {
                if (coversPoint(sprite, point)) {
                    covered[index] = true;
                    occluders.add(sprite);
                }
            });
        }

        return covered.every(Boolean)
            ? occluders
            : new Set();
    }

    function update(delta) {
        elapsed += delta;

        if (elapsed >= OCCLUSION_CHECK_INTERVAL) {
            elapsed = 0;
            targets = findOccludingObjects();

            for (const sprite of targets) {
                if (!fading.has(sprite)) {
                    fading.set(sprite, sprite.alpha);
                }
            }
        }

        for (const [sprite, originalAlpha] of fading) {
            const hidden = targets.has(sprite);

            const targetAlpha = hidden
                ? originalAlpha * OCCLUSION_ALPHA
                : originalAlpha;

            const step =
                originalAlpha *
                (1 - OCCLUSION_ALPHA) *
                delta / FADE_DURATION;

            const difference = targetAlpha - sprite.alpha;

            if (Math.abs(difference) <= step) {
                sprite.setAlpha(targetAlpha);

                if (!hidden) {
                    fading.delete(sprite);
                }
            } else {
                sprite.setAlpha(
                    sprite.alpha + Math.sign(difference) * step
                );
            }
        }
    }

    function destroy() {
        for (const [sprite, originalAlpha] of fading) {
            if (sprite.scene) {
                sprite.setAlpha(originalAlpha);
            }
        }

        fading.clear();
        targets.clear();
    }

    return { update, destroy };
}