// Decorative fish only. Time is supplied by SeaScene's RUNNING simulation.
// No physics bodies, timers, tweens, events, or persistent state.
import { seededRandom } from './seaVisuals.js';

const TAU = Math.PI * 2;
const FRAMES = 12;
const FISH_DEPTH = -9998.25; // Above plants, below surface waves and shore.
const key = (species, frame) => `sea-fish-${species}-${frame}`;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function loadSeaFishAssets(scene, base) {
    for (let species = 1; species <= 4; species++) {
        for (let frame = 0; frame < FRAMES; frame++) {
            scene.load.image(key(species, frame), `${base}sprites/environment/sea/fish/fish-${species}-${frame}.png`);
        }
    }
}

// Authored regions determine the available water; fish are not new map objects.
// Every path, formation, species and animation phase is reproducible.
export function planFishGroups(map) {
    const random = seededRandom(73197);
    const range = (a, b) => a + (b - a) * random();
    const groups = [];
    for (const region of map.regions) {
        // Storm hazards and final docking remain visually uncluttered.
        if (![0, 1, 3].includes(region.index)) continue;
        const bands = Math.max(3, Math.round(region.height / 700));
        for (let i = 0; i < bands * 2; i++) {
            const school = i < (bands - 1) * 2;
            const rx = range(85, 140), ry = range(48, 84);
            const x = (i % 2 ? .73 : .27) * map.width + range(-32, 32);
            const y = region.y + region.height * (Math.floor(i / 2) + .5) / bands + range(-30, 30);
            const species = 1 + ((region.index + i) % 4);
            const count = school ? 4 + Math.floor(random() * 3) : 1;
            const group = { x, y, rx, ry, phase: range(0, TAU), rate: range(.20, .34), direction: random() < .5 ? -1 : 1, members: [] };
            for (let j = 0; j < count; j++) {
                group.members.push({ species,
                    along: school ? -Math.floor(j / 2) * 23 + range(-4, 4) : 0,
                    side: school ? (j === 0 ? 0 : (j % 2 ? -1 : 1) * (12 + Math.floor(j / 2) * 6)) : 0,
                    size: range(27, 43) * (school ? 1 : 1.25),
                    alpha: range(.48, .72), phase: range(0, TAU), tailRate: range(1.45, 2.15)
                });
            }
            groups.push(group);
        }
    }
    return groups;
}

function position(group, member, t) {
    // Smooth curved orbit, with gentle speed changes. No wrapping or teleporting.
    const q = group.phase + group.direction * (t * group.rate + .17 * Math.sin(t * .47));
    const tx = -group.rx * Math.sin(q) * group.direction;
    const ty = group.ry * Math.cos(q) * group.direction;
    const length = Math.hypot(tx, ty);
    const dx = tx / length, dy = ty / length;
    const along = member.along + Math.sin(t * .83 + member.phase) * 3;
    const side = member.side + Math.sin(t * 1.07 + member.phase) * 4;
    return { x: group.x + group.rx * Math.cos(q) + dx * along - dy * side,
        y: group.y + group.ry * Math.sin(q) + dy * along + dx * side };
}
export function fishPose(group, member, t) {
    const p = position(group, member, t);
    const a = position(group, member, t - .015), b = position(group, member, t + .015);
    return { ...p, heading: Math.atan2(b.y - a.y, b.x - a.x),
        frame: Math.floor((t * member.tailRate + member.phase / TAU) * FRAMES) % FRAMES };
}

function boundsFor(scene, player) {
    const c = scene.cameras.main, view = c.worldView;
    const w = view?.width > 0 ? view.width : (c.width || scene.scale.width) / (c.zoom || 1);
    const h = view?.height > 0 ? view.height : (c.height || scene.scale.height) / (c.zoom || 1);
    const x = view?.width > 0 ? view.x : player.x - w / 2;
    const y = view?.height > 0 ? view.y : player.y - h / 2;
    return { left: x - 80, right: x + w + 80, top: y - 80, bottom: y + h + 80 };
}
function intersects(b, x, y, rx, ry) {
    return x + rx >= b.left && x - rx <= b.right && y + ry >= b.top && y - ry <= b.bottom;
}
function visible(image, value) {
    if (image.visible !== value) image.setVisible(value);
}
export function createSeaFish(scene, map) {
    const groups = planFishGroups(map);
    const owned = [];
    let destroyed = false;
    try {
        for (const group of groups) {
            for (const member of group.members) {
                const image = scene.add.image(group.x, group.y, key(member.species, 0));
                owned.push(image);
                image.setDepth(FISH_DEPTH).setDisplaySize(member.size, member.size * 64 / 96).setAlpha(member.alpha).setVisible(false);
                member.image = image; member.frame = 0;
            }
        }
    } catch (error) {
        for (const image of owned) image.destroy();
        throw error;
    }
    function render(player, t) {
        if (destroyed) return;
        const bounds = boundsFor(scene, player);
        for (const group of groups) {
            // Skip even the position calculations for whole off-camera schools.
            const nearby = intersects(bounds, group.x, group.y, group.rx + 95, group.ry + 95);
            for (const member of group.members) {
                const { image } = member;
                if (!nearby) { visible(image, false); continue; }
                const p = fishPose(group, member, t);
                const onScreen = intersects(bounds, p.x, p.y, member.size, member.size);
                visible(image, onScreen);
                if (!onScreen) continue;
                if (member.frame !== p.frame) {
                    image.setTexture(key(member.species, p.frame)); member.frame = p.frame;
                }
                image.setPosition(p.x, p.y).setRotation(p.heading)
                    .setAlpha(clamp(member.alpha + .035 * Math.sin(t * 1.3 + member.phase), 0, 1));
            }
        }
    }
    function destroy() {
        if (destroyed) return;
        destroyed = true;
        for (const image of owned) image.destroy();
        owned.length = groups.length = 0;
    }
    return { render, destroy };
}
