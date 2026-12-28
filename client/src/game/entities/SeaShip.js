import { SEA, SEA_FRAME_GEOMETRY } from "../config/seaConfig.js";
import { frameIndex } from "../systems/sea/seaRules.js";
export function loadSeaShipAssets(scene, kind) {
    for (let i = 1; i <= 8; i++) {
        const n = String(i).padStart(2, "0");
        scene.load.image(`sea-${kind}-${n}`, `${import.meta.env?.BASE_URL ?? "/"}assets/sprites/${kind === "enemy" ? "enemies" : "environment"}/sea/${kind}-${n}.png`);
    }
}
export function createSeaShip(scene, x, y, kind, depthSystem) {
    const isPlayer = kind === "player";
    const size = isPlayer ? 1 : 1.12;
    // Square parent ensures the Arcade body can be centered as its footprint changes.
    const parentSize = 160;
    const scale = isPlayer ? .57 : .65;
    const bodyObject = scene.add.rectangle(x, y, parentSize, parentSize, 0xffffff, 0);
    scene.physics.add.existing(bodyObject);
    bodyObject.body.setCollideWorldBounds(true);
    const sprite = scene.add.image(x, y, `sea-${kind}-06`).setScale(scale).setOrigin(.5, .58);
    const shadow = scene.add.ellipse(x, y + 8, 76 * size, 32 * size, 0x071e28, .3);
    depthSystem.registerDynamic(sprite, () => bodyObject.y + 25);
    depthSystem.registerDynamic(shadow, () => bodyObject.y - 1);
    let index = -1;
    function render(heading, integrity, water = 0, time = 0) {
        const next = frameIndex(heading);
        if (next !== index) {
            index = next;
            const frame = SEA.directionFrames[index];
            sprite.setTexture(`sea-${kind}-${String(frame).padStart(2, "0")}`);
            const [left, top, right, bottom] = SEA_FRAME_GEOMETRY[kind][frame - 1];
            sprite.setOrigin((left + right) / 512, (top + bottom) / 512);
            bodyObject.body.setSize((right - left) * scale, (bottom - top) * scale, true);
        }
        const sink = Math.max(0, water - 75) * .7;
        sprite.setPosition(bodyObject.x, bodyObject.y + sink + Math.sin(time * 2.5) * 1.3);
        shadow.setPosition(bodyObject.x, bodyObject.y + 8);
        sprite.setAlpha(integrity <= 0 ? .24 : Math.max(.45, 1 - sink / 70));
        sprite.setTint(integrity < 21 ? 0x9c9c9c : integrity < 41 ? 0xc3a99b : integrity < 61 ? 0xe3c8b5 : 0xffffff);
    }
    function muzzle(heading) {
        const frame = SEA.directionFrames[frameIndex(heading)];
        const [left, top, right, bottom, bowX, bowY] = SEA_FRAME_GEOMETRY[kind][frame - 1];
        return { x: bodyObject.x + (bowX - (left + right) / 2) * scale + Math.cos(heading) * 7,
            y: bodyObject.y + (bowY - (top + bottom) / 2) * scale + Math.sin(heading) * 7 };
    }
    function destroy() {
        depthSystem.unregister(sprite); depthSystem.unregister(shadow);
        sprite.destroy(); shadow.destroy(); bodyObject.destroy();
    }
    return { bodyObject, sprite, render, muzzle, destroy };
}
