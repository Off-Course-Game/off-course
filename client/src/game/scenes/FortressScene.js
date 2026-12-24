// import { BaseScene } from './BaseScene.js';
// import { loadPlayerAssets } from '../utils/playerAssets.js';
// import { createPlayerRuntime } from '../systems/playerRuntime.js';
// import { GAME_EVENTS } from '../config/gameEvents.js';

// const MAP_KEY = 'fortress-map';
// const MAP_URL = '/assets/maps/fortress/fortress.json';
// const GROUND_KEY = 'fortress-ground';
// const DEBUG_FORTRESS_COLLISIONS = true;
// const DEBUG_DEPTH = 1_000_000;
// const objectKey = gid => `fortress-object-${gid}`;
// const assetUrl = path => new URL(path, new URL(MAP_URL, window.location.origin)).pathname;

// export class FortressScene extends BaseScene {
//     constructor() {
//         super('FortressScene');
//         this.playerRuntime = null;
//     }

//     preload() {
//         this.loadError = null;
//         const onError = file => { this.loadError = `Asset failed: ${file.key}`; };
//         const queueAssets = map => {
//             try {
//                 const [ground, environment] = map.tilesets;
//                 if (!this.textures.exists(GROUND_KEY)) {
//                     this.load.spritesheet(GROUND_KEY, assetUrl(ground.image), {
//                         frameWidth: map.tilewidth, frameHeight: map.tileheight
//                     });
//                 }
//                 for (const tile of environment.tiles) {
//                     const key = objectKey(environment.firstgid + tile.id);
//                     if (!this.textures.exists(key)) this.load.image(key, assetUrl(tile.image));
//                 }
//             } catch (error) { this.loadError = error.message; }
//         };
//         const onMap = (_key, _type, map) => queueAssets(map);
//         this.load.on('loaderror', onError);
//         this.registerCleanup(() => {
//             this.load.off('loaderror', onError);
//             this.load.off(`filecomplete-json-${MAP_KEY}`, onMap);
//         });
//         loadPlayerAssets(this);
//         if (this.cache.json.exists(MAP_KEY)) queueAssets(this.cache.json.get(MAP_KEY));
//         else {
//             this.load.once(`filecomplete-json-${MAP_KEY}`, onMap);
//             this.load.json(MAP_KEY, MAP_URL);
//         }
//     }

//     toWorld(x, y) {
//         return {
//             x: (x - y) * this.map.tilewidth / 2 + this.map.height * this.map.tilewidth / 2,
//             y: (x + y) * this.map.tileheight / 2
//         };
//     }

//     toTile(x, y) {
//         const a = (x - this.map.height * this.map.tilewidth / 2) / this.map.tilewidth;
//         const b = y / this.map.tileheight;
//         return { x: b + a, y: b - a };
//     }

//     layer(name) {
//         const layer = this.map.layers.find(item => item.name === name);
//         if (!layer) throw new Error(`Missing fortress layer: ${name}`);
//         return layer;
//     }

//     create() {
//         try {
//             if (this.loadError) throw new Error(this.loadError);
//             this.map = this.cache.json.get(MAP_KEY);
//             if (!this.map || this.map.orientation !== 'isometric') throw new Error('Invalid fortress map');
//             const { width, height, tilewidth, tileheight } = this.map;
//             const worldWidth = (width + height) * tilewidth / 2;
//             const worldHeight = (width + height) * tileheight / 2;
//             this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
//             ['Ground', 'Beach', 'Water', 'Paths'].forEach((name, index) => {
//                 this.layer(name).data.forEach((gid, i) => {
//                     if (!gid) return;
//                     const p = this.toWorld(i % width, Math.floor(i / width));
//                     this.add.image(p.x, p.y, GROUND_KEY, gid - 1).setOrigin(.5, 0).setDepth(-100 + index);
//                 });
//             });
//             for (const object of this.layer('Environment').objects) {
//                 const p = this.toWorld(object.x / tileheight, object.y / tileheight);
//                 this.add.image(p.x, p.y, objectKey(object.gid)).setOrigin(.5, 1)
//                     .setDisplaySize(object.width, object.height).setDepth(p.y);
//             }
//             this.solids = this.layer('CollisionObjects').objects.map(o => ({
//                 x: o.x / tileheight, y: o.y / tileheight, w: o.width / tileheight, h: o.height / tileheight
//             }));
//             const boundary = this.layer('WalkableBoundary').objects[0];
//             this.boundary = boundary.polygon.map(p => ({ x: (boundary.x + p.x) / tileheight, y: (boundary.y + p.y) / tileheight }));
//             const spawn = this.layer('SpawnPoints').objects.find(o => o.name === 'Player');
//             const p = this.toWorld(spawn.x / tileheight, spawn.y / tileheight);
//             this.playerRuntime = createPlayerRuntime({
//                 scene: this, x: p.x, y: p.y, scale: .4,
//                 movementConfig: { walkSpeed: 180, runSpeed: 300, allowRunning: true }
//             });
//             this.registerCleanup(() => { this.playerRuntime?.destroy(); this.playerRuntime = null; });
//             const player = this.playerRuntime.player;
//             // this.lastPosition = { x: player.x, y: player.y };
//             // // Use the same foot reference as the shared depth system.
//             // this.footOffset = (player.body?.bottom ?? player.y) - player.y;
//             this.createCollisionDebugOverlay();
//             const camera = this.cameras.main;
//             camera.setBackgroundColor('#203e49');
//             camera.setBounds(0, 0, worldWidth, worldHeight);
//             camera.setZoom(1.4);
//             camera.startFollow(player, false, .1, .1);
//             this.registerCleanup(() => camera.stopFollow());
//             this.markReady();
//         } catch (error) {
//             this.emitGameEvent(GAME_EVENTS.LEVEL_LOAD_FAILED, { code: 'LEVEL_LOAD_FAILED', message: error.message });
//         }
//     }

//     onLevelStart() { this.playerRuntime.start(); }

//     drawDebugPolygon(graphics, points) {
//         if (!points.length) return;

//         graphics.beginPath();
//         graphics.moveTo(points[0].x, points[0].y);

//         for (let i = 1; i < points.length; i++) {
//             graphics.lineTo(points[i].x, points[i].y);
//         }

//         graphics.closePath();
//         graphics.strokePath();
//     }

//     createCollisionDebugOverlay() {
//         if (!DEBUG_FORTRESS_COLLISIONS) return;

//         this.debugStaticGraphics = this.add.graphics()
//             .setDepth(DEBUG_DEPTH);

//         this.debugPlayerGraphics = this.add.graphics()
//             .setDepth(DEBUG_DEPTH + 1);

//         const graphics = this.debugStaticGraphics;

//         // Green: walkable boundary
//         graphics.lineStyle(3, 0x00ff66, 0.95);

//         const boundaryPoints = this.boundary.map(point =>
//             this.toWorld(point.x, point.y)
//         );

//         this.drawDebugPolygon(graphics, boundaryPoints);

//         // Red: collision objects
//         graphics.lineStyle(2, 0xff3344, 0.9);

//         for (const solid of this.solids) {
//             const corners = [
//                 { x: solid.x, y: solid.y },
//                 { x: solid.x + solid.w, y: solid.y },
//                 { x: solid.x + solid.w, y: solid.y + solid.h },
//                 { x: solid.x, y: solid.y + solid.h }
//             ].map(point => this.toWorld(point.x, point.y));

//             this.drawDebugPolygon(graphics, corners);
//         }

//         this.registerCleanup(() => {
//             this.debugStaticGraphics?.destroy();
//             this.debugPlayerGraphics?.destroy();

//             this.debugStaticGraphics = null;
//             this.debugPlayerGraphics = null;
//         });

//         this.updateCollisionDebugOverlay();
//     }

//     updateCollisionDebugOverlay() {
//         const graphics = this.debugPlayerGraphics;
//         const player = this.playerRuntime?.player;
//         const body = player?.body;

//         if (!graphics || !body) return;

//         graphics.clear();

//         // Yellow: actual Phaser physics body
//         graphics.lineStyle(3, 0xffff00, 1);
//         graphics.strokeRect(
//             body.x,
//             body.y,
//             body.width,
//             body.height
//         );

//         // Yellow dot: bottom-center of physics body
//         graphics.fillStyle(0xffff00, 1);
//         graphics.fillCircle(body.center.x, body.bottom, 5);

//         // Cyan: logical foot position used by canStand()
//         const footX = body.center.x;
//         const footY = body.bottom;

//         graphics.lineStyle(2, 0x00e5ff, 1);
//         graphics.strokeCircle(footX, footY, 7);

//         graphics.lineBetween(
//             footX - 10, footY,
//             footX + 10, footY
//         );

//         graphics.lineBetween(
//             footX, footY - 10,
//             footX, footY + 10
//         );
//     }

//     insideBoundary(x, y) {
//         let inside = false;
//         const points = this.boundary;
//         for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
//             const a = points[i], b = points[j];
//             if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
//         }
//         return inside;
//     }


//     canStandAtFoot(worldX, worldY) {
//         const p = this.toTile(worldX, worldY);
//         const r = 0.14;

//         const corners = [
//             [-r, -r],
//             [-r, r],
//             [r, -r],
//             [r, r]
//         ];

//         const inside = corners.every(([dx, dy]) =>
//             this.insideBoundary(p.x + dx, p.y + dy)
//         );

//         if (!inside) return false;

//         const blockedByObject = this.solids.some(o =>
//             p.x + r > o.x &&
//             p.x - r < o.x + o.w &&
//             p.y + r > o.y &&
//             p.y - r < o.y + o.h
//         );

//         return !blockedByObject;
//     }

//     isWalkablePath(startX, startY, dx, dy) {
//         const distance = Math.hypot(dx, dy);
//         const steps = Math.max(1, Math.ceil(distance / 3));

//         for (let i = 1; i <= steps; i++) {
//             const progress = i / steps;

//             const x = startX + dx * progress;
//             const y = startY + dy * progress;

//             if (!this.canStandAtFoot(x, y)) {
//                 return false;
//             }
//         }

//         return true;
//     }

//     constrainMovement(delta) {
//         const player = this.playerRuntime.player;
//         const body = player.body;

//         if (!body) return;

//         const vx = body.velocity.x;
//         const vy = body.velocity.y;

//         if (vx === 0 && vy === 0) return;

//         // Actual foot reference: bottom-center of physics body.
//         const footX = body.center.x;
//         const footY = body.bottom;

//         const seconds = delta / 1000;

//         const dx = vx * seconds;
//         const dy = vy * seconds;

//         // Allow the complete movement if the path is clear.
//         if (this.isWalkablePath(footX, footY, dx, dy)) {
//             return;
//         }

//         // Try horizontal and vertical movement separately.
//         const canMoveX = this.isWalkablePath(
//             footX, footY, dx, 0
//         );

//         const canMoveY = this.isWalkablePath(
//             footX, footY, 0, dy
//         );

//         // Preserve sliding along obstacles.
//         if (canMoveX && canMoveY) {
//             if (Math.abs(dx) >= Math.abs(dy)) {
//                 player.setVelocity(vx, 0);
//             } else {
//                 player.setVelocity(0, vy);
//             }
//         } else if (canMoveX) {
//             player.setVelocity(vx, 0);
//         } else if (canMoveY) {
//             player.setVelocity(0, vy);
//         } else {
//             player.setVelocity(0, 0);
//         }
//     }


//     update(_time, delta) {
//         if (!this.isLevelStarted || !this.playerRuntime) {
//             return;
//         }

//         this.playerRuntime.update(delta);

//         // Enforce map boundaries and object collision.
//         this.constrainMovement(delta);

//         this.updateCollisionDebugOverlay();
//     }

// }

import { BaseScene } from './BaseScene.js';
import { loadPlayerAssets } from '../utils/playerAssets.js';
import { createPlayerRuntime } from '../systems/playerRuntime.js';
import { GAME_EVENTS } from '../config/gameEvents.js';

import { footprintBoxes, referenceWidths } from '../config/fortressFootprints.js';
import { sortStatic, actorDepth } from '../systems/isoDepth.js';

const MAP_KEY = 'fortress-map';
const MAP_URL = '/assets/maps/fortress/fortress.json';
const GROUND_KEY = 'fortress-ground';
const DEBUG_FORTRESS_COLLISIONS = true;
const DEBUG_DEPTH = 1_000_000;
const FOOT_RADIUS = 0.16;            // tiles
const FADE_MAX = 0.3;                // strongest fade: alpha 0.7
const FADE_MS = 180;                 // time constant of the fade in/out
// [horizontal offset from the player in px, strength]; the outer samples start
// fading the next wall segment before the player reaches it.
const FADE_SAMPLES = [[0, 1], [-25, .8], [25, .8], [-55, .5], [55, .5], [-90, .2], [90, .2]];
const FADE_HEIGHTS = [15, 40, 65];   // px above the feet
const WALL_SHEAR = 0.22;             // wall art slope (~0.72) -> isometric slope (0.5)
const objectKey = gid => `fortress-object-${gid}`;
const assetUrl = path => new URL(path, new URL(MAP_URL, window.location.origin)).pathname;

export class FortressScene extends BaseScene {
    constructor() {
        super('FortressScene');
        this.playerRuntime = null;
    }

    preload() {
        this.loadError = null;
        const onError = file => { this.loadError = `Asset failed: ${file.key}`; };
        const queueAssets = map => {
            try {
                const [ground, environment] = map.tilesets;
                if (!this.textures.exists(GROUND_KEY)) {
                    this.load.spritesheet(GROUND_KEY, assetUrl(ground.image), {
                        frameWidth: map.tilewidth, frameHeight: map.tileheight
                    });
                }
                for (const tile of environment.tiles) {
                    const key = objectKey(environment.firstgid + tile.id);
                    if (!this.textures.exists(key)) this.load.image(key, assetUrl(tile.image));
                }
            } catch (error) { this.loadError = error.message; }
        };
        const onMap = (_key, _type, map) => queueAssets(map);
        this.load.on('loaderror', onError);
        this.registerCleanup(() => {
            this.load.off('loaderror', onError);
            this.load.off(`filecomplete-json-${MAP_KEY}`, onMap);
        });
        loadPlayerAssets(this);
        if (this.cache.json.exists(MAP_KEY)) queueAssets(this.cache.json.get(MAP_KEY));
        else {
            this.load.once(`filecomplete-json-${MAP_KEY}`, onMap);
            this.load.json(MAP_KEY, MAP_URL);
        }
    }

    toWorld(x, y) {
        return {
            x: (x - y) * this.map.tilewidth / 2 + this.map.height * this.map.tilewidth / 2,
            y: (x + y) * this.map.tileheight / 2
        };
    }

    toTile(x, y) {
        const a = (x - this.map.height * this.map.tilewidth / 2) / this.map.tilewidth;
        const b = y / this.map.tileheight;
        return { x: b + a, y: b - a };
    }

    layer(name) {
        const layer = this.map.layers.find(item => item.name === name);
        if (!layer) throw new Error(`Missing fortress layer: ${name}`);
        return layer;
    }

    create() {
        try {
            if (this.loadError) throw new Error(this.loadError);
            this.map = this.cache.json.get(MAP_KEY);
            if (!this.map || this.map.orientation !== 'isometric') throw new Error('Invalid fortress map');
            const { width, height, tilewidth, tileheight } = this.map;
            const worldWidth = (width + height) * tilewidth / 2;
            const worldHeight = (width + height) * tileheight / 2;
            this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
            ['Ground', 'Beach', 'Water', 'Paths'].forEach((name, index) => {
                this.layer(name).data.forEach((gid, i) => {
                    if (!gid) return;
                    const p = this.toWorld(i % width, Math.floor(i / width));
                    this.add.image(p.x, p.y, GROUND_KEY, gid - 1).setOrigin(.5, 0).setDepth(-100 + index);
                });
            });
            this.createEnvironment(tileheight);
            const boundary = this.layer('WalkableBoundary').objects[0];
            this.boundary = boundary.polygon.map(p => ({ x: (boundary.x + p.x) / tileheight, y: (boundary.y + p.y) / tileheight }));
            const spawn = this.layer('SpawnPoints').objects.find(o => o.name === 'Player');
            const p = this.toWorld(spawn.x / tileheight, spawn.y / tileheight);
            this.playerRuntime = createPlayerRuntime({
                scene: this, x: p.x, y: p.y, scale: .4,
                movementConfig: { walkSpeed: 180, runSpeed: 300, allowRunning: true }
            });
            this.registerCleanup(() => { this.playerRuntime?.destroy(); this.playerRuntime = null; });
            const player = this.playerRuntime.player;
            // this.lastPosition = { x: player.x, y: player.y };
            // // Use the same foot reference as the shared depth system.
            // this.footOffset = (player.body?.bottom ?? player.y) - player.y;
            this.createCollisionDebugOverlay();
            const camera = this.cameras.main;
            camera.setBackgroundColor('#203e49');
            camera.setBounds(0, 0, worldWidth, worldHeight);
            camera.setZoom(1.4);
            camera.startFollow(player, false, .1, .1);
            this.registerCleanup(() => camera.stopFollow());
            this.markReady();
        } catch (error) {
            this.emitGameEvent(GAME_EVENTS.LEVEL_LOAD_FAILED, { code: 'LEVEL_LOAD_FAILED', message: error.message });
        }
    }

    createEnvironment(tileheight) {
        const prop = (o, name) => o.properties.find(p => p.name === name)?.value;
        const solidIds = new Set(this.layer('CollisionObjects').objects.map(o => prop(o, 'layoutIndex')));
        const objects = this.layer('Environment').objects.map(o => ({
            ...o, key: prop(o, 'assetKey'), solid: solidIds.has(prop(o, 'layoutIndex'))
        }));
        const ref = referenceWidths(objects, o => o.solid);
        this.solids = [];
        this.props = objects.map(o => {
            const footX = o.x / tileheight, footY = o.y / tileheight;
            const p = this.toWorld(footX, footY);
            const wall = o.key === 'wallX' || o.key === 'wallY';
            const texture = wall ? this.shearWall(objectKey(o.gid), o.key === 'wallX' ? -WALL_SHEAR : WALL_SHEAR) : objectKey(o.gid);
            const source = this.textures.get(texture).getSourceImage();
            const height = wall ? o.width * source.height / source.width : o.height;
            const image = this.add.image(p.x, p.y, texture).setOrigin(.5, 1).setDisplaySize(o.width, height);
            const boxes = o.solid ? footprintBoxes(o.key, footX, footY, o.width / (ref[o.key] ?? o.width)) : [];
            this.solids.push(...boxes);
            const all = boxes.length ? boxes : [{ x0: footX - .2, y0: footY - .2, x1: footX - .1, y1: footY - .1 }];
            const box = {
                x0: Math.min(...all.map(b => b.x0)), y0: Math.min(...all.map(b => b.y0)),
                x1: Math.max(...all.map(b => b.x1)), y1: Math.max(...all.map(b => b.y1))
            };
            return { image, box, rect: image.getBounds() };
        });
        sortStatic(this.props);
        this.props.forEach(item => item.image.setDepth(item.depth));
    }

    shearWall(key, shear) {
        const sheared = `${key}-iso`;
        if (this.textures.exists(sheared)) return sheared;
        const source = this.textures.get(key).getSourceImage();
        const pad = Math.ceil(Math.abs(shear) * source.width);
        const canvas = this.textures.createCanvas(sheared, source.width, source.height + pad);
        canvas.context.setTransform(1, shear, 0, 1, 0, shear < 0 ? pad : 0);
        canvas.context.drawImage(source, 0, 0);
        canvas.refresh();
        return sheared;
    }

    getPlayerDepth() {
        const player = this.playerRuntime.player;
        const foot = this.toTile(player.body.center.x, player.body.center.y);
        const r = FOOT_RADIUS;
        const box = { x0: foot.x - r, y0: foot.y - r, x1: foot.x + r, y1: foot.y + r };
        return actorDepth(this.props, box, player.getBounds());
    }

    updateOcclusionFade(delta) {
        const player = this.playerRuntime.player;
        const { x, y } = player.body.center;
        const depth = player.depth;

        const blend = 1 - Math.exp(-delta / FADE_MS);
        for (const item of this.props) {
            const target = item.depth > depth ? 1 - FADE_MAX * this.coverStrength(item, x, y) : 1;
            const { image } = item;
            if (image.alpha !== target) {
                const next = image.alpha + (target - image.alpha) * blend;
                image.setAlpha(Math.abs(next - target) < .01 ? target : next);
            }
        }
    }

    /** 0..1: how strongly this sprite's opaque pixels cover the area around the player. */
    coverStrength({ image, rect }, x, y) {
        if (rect.right < x - 90 || rect.left > x + 90 || rect.bottom < y - 65 || rect.top > y - 15) return 0;
        let strength = 0;
        for (const [offset, weight] of FADE_SAMPLES) {
            if (weight <= strength) continue;
            const covered = FADE_HEIGHTS.some(height => {
                const u = (x + offset - (image.x - image.displayWidth / 2)) / image.scaleX;
                const v = (y - height - (image.y - image.displayHeight)) / image.scaleY;
                if (u < 0 || v < 0 || u >= image.width || v >= image.height) return false;
                return this.textures.getPixelAlpha(Math.floor(u), Math.floor(v), image.texture.key) > 128;
            });
            if (covered) strength = weight;
        }
        return strength;
    }

    onLevelStart() { this.playerRuntime.start(); }

    drawDebugPolygon(graphics, points) {
        if (!points.length) return;

        graphics.beginPath();
        graphics.moveTo(points[0].x, points[0].y);

        for (let i = 1; i < points.length; i++) {
            graphics.lineTo(points[i].x, points[i].y);
        }

        graphics.closePath();
        graphics.strokePath();
    }

    createCollisionDebugOverlay() {
        if (!DEBUG_FORTRESS_COLLISIONS) return;

        this.debugStaticGraphics = this.add.graphics()
            .setDepth(DEBUG_DEPTH);

        this.debugPlayerGraphics = this.add.graphics()
            .setDepth(DEBUG_DEPTH + 1);

        const graphics = this.debugStaticGraphics;

        // Green: walkable boundary
        graphics.lineStyle(3, 0x00ff66, 0.95);

        const boundaryPoints = this.boundary.map(point =>
            this.toWorld(point.x, point.y)
        );

        this.drawDebugPolygon(graphics, boundaryPoints);

        // Red: collision objects
        graphics.lineStyle(2, 0xff3344, 0.9);

        for (const { x0, y0, x1, y1 } of this.solids) {
            this.drawDebugPolygon(graphics,
                [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => this.toWorld(x, y)));
        }

        this.registerCleanup(() => {
            this.debugStaticGraphics?.destroy();
            this.debugPlayerGraphics?.destroy();

            this.debugStaticGraphics = null;
            this.debugPlayerGraphics = null;
        });

        this.updateCollisionDebugOverlay();
    }

    updateCollisionDebugOverlay() {
        const graphics = this.debugPlayerGraphics;
        const player = this.playerRuntime?.player;
        const body = player?.body;

        if (!graphics || !body) return;

        graphics.clear();

        // Yellow: actual Phaser physics body
        graphics.lineStyle(3, 0xffff00, 1);
        graphics.strokeRect(
            body.x,
            body.y,
            body.width,
            body.height
        );

        // Yellow dot: bottom-center of physics body
        graphics.fillStyle(0xffff00, 1);
        graphics.fillCircle(body.center.x, body.center.y, 5);

        // Cyan: logical foot position used by canStand()
        const footX = body.center.x;
        const footY = body.center.y;

        graphics.lineStyle(2, 0x00e5ff, 1);
        graphics.strokeCircle(footX, footY, 7);

        graphics.lineBetween(
            footX - 10, footY,
            footX + 10, footY
        );

        graphics.lineBetween(
            footX, footY - 10,
            footX, footY + 10
        );
    }

    insideBoundary(x, y) {
        let inside = false;
        const points = this.boundary;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
            const a = points[i], b = points[j];
            if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
        }
        return inside;
    }


    canStandAtFoot(worldX, worldY) {
        const p = this.toTile(worldX, worldY);
        const r = FOOT_RADIUS;
        const inside = [[-r, -r], [-r, r], [r, -r], [r, r]]
            .every(([dx, dy]) => this.insideBoundary(p.x + dx, p.y + dy));
        return inside && !this.solids.some(o =>
            p.x + r > o.x0 && p.x - r < o.x1 && p.y + r > o.y0 && p.y - r < o.y1);
    }

    isWalkablePath(startX, startY, dx, dy) {
        const distance = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(distance / 3));

        for (let i = 1; i <= steps; i++) {
            const progress = i / steps;

            const x = startX + dx * progress;
            const y = startY + dy * progress;

            if (!this.canStandAtFoot(x, y)) {
                return false;
            }
        }

        return true;
    }

    constrainMovement(delta) {
        const player = this.playerRuntime.player;
        const body = player.body;
        if (!body) return;

        const { x: vx, y: vy } = body.velocity;
        if (vx === 0 && vy === 0) return;

        const footX = body.center.x, footY = body.center.y;
        // Never look ahead less than one physics step (matters on 120/144Hz screens).
        const seconds = Math.max(delta / 1000, 1 / this.physics.world.fps);
        const dx = vx * seconds, dy = vy * seconds;
        if (this.isWalkablePath(footX, footY, dx, dy)) return;

        // Slide along the TILE axes: walls are diagonal on screen.
        const { tilewidth: tw, tileheight: th } = this.map;
        const tileX = dx / tw + dy / th, tileY = dy / th - dx / tw;
        const options = [[tileX, 0], [0, tileY]]
            .sort((a, b) => Math.abs(b[0] + b[1]) - Math.abs(a[0] + a[1]));
        for (const [a, b] of options) {
            const mx = (a - b) * tw / 2, my = (a + b) * th / 2;
            if (Math.hypot(mx, my) > .5 && this.isWalkablePath(footX, footY, mx, my)) {
                player.setVelocity(mx / seconds, my / seconds);
                return;
            }
        }
        player.setVelocity(0, 0);
    }

    update(_time, delta) {
        if (!this.isLevelStarted || !this.playerRuntime) {
            return;
        }

        this.playerRuntime.update(delta);

        // Enforce map boundaries and object collision.
        this.constrainMovement(delta);

        // The shared depth system sorts by a single y value; override it here
        // (after playerRuntime.update) with this map's footprint-aware depth.
        this.playerRuntime.player.setDepth(this.getPlayerDepth());
        this.updateOcclusionFade(delta);
        this.updateCollisionDebugOverlay();
    }

}