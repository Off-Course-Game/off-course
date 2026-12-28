// Drawing only: moving water surface and breaking foam around the rocks. No physics, timers or events.
import { loopFrame } from "./seaArt.js";

export function createSeaScenery(scene, map) {
    const owned = [];
    const own = o => { owned.push(o); return o; };
    const width = scene.scale.width + 128, height = scene.scale.height + 128;
    // Above the depth tint (-9998.5), below the shore layer (-9998), so land is never washed over.
    const swell = own(scene.add.tileSprite(0, 0, width, height, "sea3-swell").setOrigin(0).setDepth(-9998.4).setAlpha(.7));
    const glint = own(scene.add.tileSprite(0, 0, width, height, "sea3-glint").setOrigin(0).setDepth(-9998.3));
    const rocks = map.rocks.map((o, i) => ({
        y: o.y + o.height / 2,
        foam: own(scene.add.image(o.x + o.width / 2, o.y + o.height / 2 + o.height * .12, "sea3-foam", 0)
            .setDisplaySize(o.width * 1.55, o.height * .98).setDepth(-11).setAlpha(.85).setVisible(false)),
        offset: i * 2.7
    }));

    function render(time) {
        const view = scene.cameras.main.worldView;
        const x = Math.floor(view.x) - 64, y = Math.floor(view.y) - 64;
        swell.setPosition(x, y); glint.setPosition(x, y);
        swell.tilePositionX = x + time * 9; swell.tilePositionY = y - time * 17;
        glint.tilePositionX = x - time * 13; glint.tilePositionY = y - time * 8;
        glint.setAlpha(.5 + .2 * Math.sin(time * 1.3));
        for (const r of rocks) {
            const near = r.y > view.y - 180 && r.y < view.y + view.height + 180;
            if (r.foam.visible !== near) r.foam.setVisible(near);
            if (near) r.foam.setFrame(loopFrame(time, 6, 8, r.offset));
        }
    }
    function destroy() { for (const o of owned) o.destroy(); owned.length = rocks.length = 0; }
    return { render, destroy };
}
