// Captions that live in the level itself: lettering in the sky and speech
// bubbles that stay with whoever is talking.

const DEPTH = 30000;
const FONT = '"Cinzel", Georgia, serif';
// Screen pixels kept clear of the edges (the letterbox bars cover 9%).
const SIDE = 24;
const BAR = 0.11;

function lettering(scene, text) {
    return scene.add.text(0, 0, text, {
        fontFamily: FONT,
        fontSize: "40px",
        fontStyle: "bold",
        color: "#ffe6a6",
        stroke: "#2a1204",
        strokeThickness: 8,
        align: "center",
        wordWrap: { width: 640 }
    })
        .setOrigin(0.5, 1)
        .setShadow(0, 5, "rgba(0,0,0,0.75)", 12, true, true)
        .setResolution(2);
}

function bubble(scene, text) {
    const words = scene.add.text(0, 0, text, {
        fontFamily: FONT,
        fontSize: "24px",
        fontStyle: "bold",
        color: "#3b2210",
        align: "center",
        wordWrap: { width: 440 }
    }).setOrigin(0.5).setResolution(2);

    const width = words.width + 44;
    const height = words.height + 28;
    const top = -height - 20;
    words.setPosition(0, top + height / 2);

    const paper = scene.add.graphics();
    paper.fillStyle(0x000000, 0.35).fillRoundedRect(-width / 2 + 4, top + 6, width, height, 18);
    paper.fillStyle(0xf8dfa0, 1).lineStyle(4, 0x8a5a1c, 1);
    paper.fillRoundedRect(-width / 2, top, width, height, 18);
    paper.strokeRoundedRect(-width / 2, top, width, height, 18);
    paper.fillTriangle(-13, -21, 13, -21, 0, 0);
    paper.lineBetween(-13, -20, 0, 0).lineBetween(0, 0, 13, -20);

    return scene.add.container(0, 0, [paper, words]).setSize(width, height + 20);
}

/**
 * Shows `text` at `at()` (a world point, the bottom centre of the caption)
 * and keeps it readable and on screen while the camera moves and zooms.
 */
export function worldCaption(scene, director, text, { at, speech = false }) {
    if (director.skipped) return null;

    const label = director.prop(speech ? bubble(scene, text) : lettering(scene, text));
    const camera = scene.cameras.main;
    const grow = { value: 0.6 };

    const place = () => {
        // The director destroys its props when the scene ends.
        if (!label.scene) {
            scene.events.off("postupdate", place);
            return;
        }

        const zoom = camera.zoom;
        const size = grow.value / zoom;
        const halfWidth = camera.width / zoom / 2;
        const halfHeight = camera.height / zoom / 2;
        const { x: midX, y: midY } = camera.midPoint;
        const target = at();
        const reach = (label.width * size) / 2 + SIDE / zoom;
        const tall = (label.height * size) + (camera.height * BAR) / zoom;

        label.setScale(size).setDepth(DEPTH);
        label.setPosition(
            Math.min(Math.max(target.x, midX - halfWidth + reach), midX + halfWidth - reach),
            Math.min(
                Math.max(target.y, midY - halfHeight + tall),
                midY + halfHeight - (camera.height * BAR) / zoom
            )
        );
    };

    label.setAlpha(0);
    scene.events.on("postupdate", place);
    place();
    scene.tweens.add({ targets: label, alpha: 1, duration: 350 });
    scene.tweens.add({ targets: grow, value: 1, duration: 450, ease: "Back.easeOut" });

    return label;
}
