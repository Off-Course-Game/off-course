// Visual-only whirlpools. Geometry and forces remain in seaWorld.effects.
const TAU = Math.PI * 2;
const KEYS = ["sea-vortex-core-v1", "sea-vortex-outer-v1", "sea-vortex-inner-v1"];
export function loadSeaVortexAssets(scene, base) {
    for (let i = 0; i < KEYS.length; i++) scene.load.image(KEYS[i], `${base}sprites/environment/sea/art/vortex-${["core", "outer", "inner"][i]}.png`);
}
export const seaVortexTextureKeys = KEYS;
export function vortexGeometry(w) {
    return { x: w.x + w.width / 2, y: w.y + w.height / 2, radius: w.width / 2 };
}
export function inwardParticle(t, i, phase = 0) {
    const u = ((t * (.21 + i % 5 * .017) + i * .61803398875 + phase) % 1 + 1) % 1;
    const r = .94 * (1 - u) ** .8;
    const a = i * 2.39996323 + phase - t * .7 - u * TAU * 1.5;
    return { x: r * Math.cos(a), y: r * Math.sin(a), alpha: Math.sin(Math.PI * u) * .66, size: 1.1 + (1-u)*1.8 };
}
export function createSeaVortices(scene, map) {
    const records = [];
    let destroyed = false;
    const owned = [];
    try {
        for (const [i, w] of map.whirlpools.entries()) {
            const g = vortexGeometry(w);
            const images = KEYS.map((key,j) => {
                const image = scene.add.image(g.x,g.y,key);
                owned.push(image);
                image.setDisplaySize(g.radius*2,g.radius*2).setDepth(-12+j*.3).setVisible(false);
                return image;
            });
            const foam = scene.add.graphics().setDepth(-10.8).setVisible(false);
            owned.push(foam);
            records.push({ ...g, images, foam, phase:i*.83 });
        }
    } catch (error) { for (const object of owned) object.destroy(); throw error; }
    function render(player,t) {
        if (destroyed) return;
        const view = scene.cameras.main.worldView;
        for (const r of records) {
            const margin = r.radius + 130;
            const near = view?.width > 0 && view?.height > 0
                ? r.x >= view.x-margin && r.x <= view.x+view.width+margin && r.y >= view.y-margin && r.y <= view.y+view.height+margin
                : Math.abs(player.y-r.y) < 850;
            for (const image of r.images) if (image.visible !== near) image.setVisible(near);
            if (r.foam.visible !== near) r.foam.setVisible(near);
            if (!near) continue;
            r.images[1].setRotation(-t*.38+r.phase);
            r.images[2].setRotation(-t*.77+r.phase*2);
            r.foam.clear();
            for (let i=0;i<42;i++) {
                const p=inwardParticle(t,i,r.phase);
                r.foam.fillStyle(i%3===0?0xe0f9f4:0x83cbd0,p.alpha).fillCircle(r.x+p.x*r.radius,r.y+p.y*r.radius,p.size);
            }
        }
    }
    function destroy(){if(destroyed)return;destroyed=true;for(const object of owned)object.destroy();owned.length=records.length=0;}
    return {render,destroy};
}
