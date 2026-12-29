import { loadPlayerAssets } from "../utils/playerAssets.js";
import { createPlayerRuntime } from "../systems/playerRuntime.js";
import { BaseScene } from "./BaseScene.js";
import {
    loadTownVisualAssets, getTownPaddingGid,
    renderTownDressing, resolveTownVisualAsset
} from "../visuals/townVisualsV11.js";
import {
    loadPirateAssets,
    createPirateAnimations
} from "../utils/pirateAssets.js";

import { createPirate } from "../entities/Pirate.js";
import { createTownNavigation } from "../systems/townNavigation.js";
import {
    createPirateChaseSystem
} from "../systems/pirateChaseSystem.js";
import { createInteractionSystem } from "../systems/interactionSystem.js";
import { createProjectileSystem } from "../systems/townProjectileSystem.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { MetricSystem } from "../systems/MetricSystem.js";
import { getHudConfig } from "../config/hudConfig.js";
import { eventBus } from "../utils/eventBus.js";
import {
    calculateTownGuidance
} from "../utils/townGuidance.js";
import {
    NO_TOWN_GUIDANCE_OBJECTIVE,
    MAP_COLLECTION_OBJECTIVE
} from "../config/townGuidancePresentation.js";

import { playTownIntro, playTownOutro } from "../cinematics/townCinematics.js";

const MAP_KEY = "town-map";
const MAP_URL = "/assets/maps/town/town.json";
const VISUAL_PADDING = 10;
const SHOW_COLLISIONS = false;
const SHOW_NAVIGATION = false;
const STONE_TEXTURE_KEY = "town-stone";
const STONE_TEXTURE_URL = "/assets/ui/hud/hud-icon-stones.png";

const STONE_DISPLAY_SIZE = 24;
const STONE_PICKUP_SIZE = 30;
const STONE_THROW_CONFIG = Object.freeze({
    speed: 550,
    maxDistance: 500,
    lifetimeMs: 1000,
    displaySize: 16,
    bodySize: 14
});
const STONE_HIT_CONFIG = Object.freeze({
    firstHitScore: 100,
    secondHitScore: 300,
    hitsToDefeat: 2,
    speedMultiplier: 0.5,
    slowdownDurationMs: 2000,
    flashDurationMs: 250,
    flashColor: 0xff4444
});
const PIRATE_GROUP_CONFIG = Object.freeze({
    count: 4,
    speed: 150,
    spawnSpacing: 75,
    laneOffset: 35,
    separationDistance: 65
});
const MAP_TEXTURE_KEY = "town-stolen-map";

const MAP_COLLECTIBLE_CONFIG = Object.freeze({
    displaySize: 60,
    bodySize: 40,
    interactionId: "town-stolen-map"
});
const TOWN_WIN_CONFIG = Object.freeze({
    minimumScore: 300
});
const GUIDANCE_UPDATE_INTERVAL_MS = 250;
const MAP_DROPPED_ALERT_ID = "town-map-dropped";

export class TownScene extends BaseScene {
    constructor() {
        super("TownScene");

        this.playerRuntime = null;
        this.townMap = null;
        this.lastWalkablePosition = null;
        this.pirates = [];
        this.townNavigation = null;
        this.navigationDebug = null;
        this.interactionSystem = null;
        this.stones = 0;
        this.score = 0;
        this.metricSystem = null;
        this.remainingStones = 0;
        this.projectileSystem = null;
        this.townObstacles = [];
        this.throwInputEnabled = false;
        this.mapCollected = false;
        this.mapDropped = false;
        this.droppedMap = null;
        this.outroPlaying = false;
    }


    preload() {
        loadTownVisualAssets(this);
        loadPlayerAssets(this);
        loadPirateAssets(this);

        if (!this.textures.exists(MAP_TEXTURE_KEY)) {
            this.load.image(
                MAP_TEXTURE_KEY,
                "/assets/ui/hud/hud-icon-map.png"
            );
        }

        this.load.json(MAP_KEY, MAP_URL);

        // Load the assets referenced by the Tiled map.
        this.load.once(`filecomplete-json-${MAP_KEY}`, () => {
            const map = this.cache.json.get(MAP_KEY);

            this.loadTownAssets(map);
        });

        if (!this.textures.exists(STONE_TEXTURE_KEY)) {
            this.load.image(
                STONE_TEXTURE_KEY,
                STONE_TEXTURE_URL
            );
        }
    }


    loadTownAssets(map) {
        for (const tileset of map.tilesets) {
            if (tileset.image) {
                const key = `town-tileset-${tileset.firstgid}`;

                if (!this.textures.exists(key)) {
                    this.load.spritesheet(
                        key,
                        this.resolveAssetUrl(tileset.image),
                        {
                            frameWidth: tileset.tilewidth,
                            frameHeight: tileset.tileheight
                        }
                    );
                }

                continue;
            }

            for (const tile of tileset.tiles ?? []) {
                const gid = tileset.firstgid + tile.id;
                const key = `town-object-${gid}`;

                if (!this.textures.exists(key)) {
                    this.load.image(
                        key,
                        this.resolveAssetUrl(tile.image)
                    );
                }
            }
        }
    }

    resolveAssetUrl(relativePath) {
        return new URL(
            resolveTownVisualAsset(relativePath),
            new URL(MAP_URL, window.location.origin)
        ).pathname;
    }

    create() {
        const map = this.cache.json.get(MAP_KEY);

        this.townMap = map;

        this.renderVisualPadding(map);
        this.renderGround(map);
        this.renderEnvironment(map);
        renderTownDressing(this, map);

        this.createTownPlayer(map);

        this.stones = 0;
        this.score = 0;
        this.remainingStones = 0;

        this.mapCollected = false;
        this.mapDropped = false;
        this.droppedMap = null;
        this.outroPlaying = false;
        this.lastGuidanceUpdateTime = null;

        this.createTownInteractions();
        this.createTownStones(map);

        this.createTownCollisions(map);
        this.createNavigation(map);

        this.createTownPirates(map);
        this.assignMapCarrier();
        this.createPirateChases();

        this.createTownProjectileSystem();
        this.createTownThrowInput();

        this.lastNavigationDebugTime = null;
        this.createNavigationDebug();

        this.configureCamera(map);

        this.createTownMetrics();

        this.markReady();
    }

    createTownMetrics() {
        this.metricSystem = new MetricSystem({
            levelId: this.levelId,
            attemptId: this.attemptId,
            definitions: getHudConfig(this.levelId),
            eventBus,
            gameEvents: GAME_EVENTS
        });

        this.registerCleanup(() => {
            this.metricSystem?.destroy();
            this.metricSystem = null;
        });

        this.metricSystem.setMetric("score", this.score);
        this.metricSystem.setMetric("stones", this.stones);

        this.metricSystem.setObjective(
            "Chase the pirates and recover the stolen map."
        );
    }
    updateTownGuidance(time) {
        if (
            !Number.isFinite(time) ||
            !this.metricSystem ||
            !this.townNavigation
        ) {
            return;
        }

        if (
            this.lastGuidanceUpdateTime !== null &&
            time - this.lastGuidanceUpdateTime <
            GUIDANCE_UPDATE_INTERVAL_MS
        ) {
            return;
        }

        this.lastGuidanceUpdateTime = time;

        const player = this.playerRuntime?.player;

        if (!player?.active) {
            return;
        }

        const playerPosition =
            player.body?.center ?? player;

        const guidance = calculateTownGuidance({
            playerPosition,
            activePirates: this.getActivePirates(),
            score: this.score,
            minimumScore: TOWN_WIN_CONFIG.minimumScore,
            mapDropped: this.mapDropped,
            mapCollected: this.mapCollected,
            droppedMap: this.droppedMap,
            navigation: this.townNavigation
        });

        if (!guidance) {
            // Hide stale guidance through the existing
            // objective presentation channel.
            this.metricSystem.setObjective(
                NO_TOWN_GUIDANCE_OBJECTIVE
            );

            return;
        }

        const objective = guidance.targetType === "map"
            ? MAP_COLLECTION_OBJECTIVE
            : this.mapDropped
                ? `Chase the remaining pirates until you reach ${TOWN_WIN_CONFIG.minimumScore} points.`
                : "Chase the pirates and recover the stolen map.";
        this.metricSystem.setObjective(objective);

        this.metricSystem.setContinuousMetric(
            "chaseDirection",
            guidance.heading,
            time
        );
    }

    tileToWorld(map, tileX, tileY) {
        return {
            x:
                (tileX - tileY) * map.tilewidth / 2 +
                map.height * map.tilewidth / 2,

            y:
                (tileX + tileY) * map.tileheight / 2
        };
    }

    renderGround(map) {
        const layers = ["Ground", "Water", "Docks"];

        layers.forEach((layerName, layerIndex) => {
            const layer = map.layers.find(
                item => item.name === layerName
            );

            if (!layer) return;

            layer.data.forEach((gid, index) => {
                if (gid === 0) return;

                const tileX = index % map.width;
                const tileY = Math.floor(index / map.width);

                const position = this.tileToWorld(
                    map,
                    tileX,
                    tileY
                );

                const tileset = map.tilesets
                    .filter(item => item.firstgid <= gid)
                    .at(-1);

                const frame = gid - tileset.firstgid;

                this.add.image(
                    position.x,
                    position.y,
                    `town-tileset-${tileset.firstgid}`,
                    frame
                )
                    .setOrigin(0.5, 0)
                    .setDepth(-100 + layerIndex);
            });
        });
    }

    renderEnvironment(map) {
        const layer = map.layers.find(
            item => item.name === "Environment"
        );

        if (!layer) return;

        for (const object of layer.objects) {
            const position = this.tileToWorld(
                map,
                object.x / map.tileheight,
                object.y / map.tileheight
            );

            this.add.image(
                position.x,
                position.y,
                `town-object-${object.gid}`
            )
                .setOrigin(0.5, 1)
                .setDisplaySize(
                    object.width,
                    object.height
                )
                .setDepth(position.y);
        }
    }

    configureCamera(map) {
        const worldWidth =
            (map.width + map.height) *
            map.tilewidth / 2;

        const worldHeight =
            (map.width + map.height) *
            map.tileheight / 2;

        this.physics.world.setBounds(
            0,
            0,
            worldWidth,
            worldHeight
        );

        const camera = this.cameras.main;

        camera.setBackgroundColor("#173b46");

        const paddingX =
            VISUAL_PADDING * map.tilewidth;

        const paddingY =
            VISUAL_PADDING * map.tileheight;

        camera.setBounds(
            -paddingX,
            -paddingY,
            worldWidth + paddingX * 2,
            worldHeight + paddingY * 2
        );

        camera.setZoom(1.4);

        camera.startFollow(
            this.playerRuntime.player,
            false,
            0.1,
            0.1
        );

        this.registerCleanup(() => {
            camera.stopFollow();
        });
    }


    createTownPlayer(map) {
        const spawnLayer = map.layers.find(
            layer => layer.name === "SpawnPoints"
        );

        const spawn = spawnLayer?.objects.find(
            object => object.name === "Player"
        );

        if (!spawn) {
            throw new Error("Town player spawn point is missing");
        }

        const position = this.tileToWorld(
            map,
            spawn.x / map.tileheight,
            spawn.y / map.tileheight
        );

        this.playerRuntime = createPlayerRuntime({
            scene: this,
            x: position.x,
            y: position.y,
            scale: 0.4,
            movementConfig: {
                walkSpeed: 180,
                runSpeed: 300,
                allowRunning: true,
                movementMode: "isometric",
                isometricRatio: map.tileheight / map.tilewidth
            }
        });
        this.lastWalkablePosition = {
            x: position.x,
            y: position.y
        };

        this.registerCleanup(() => {
            this.playerRuntime?.destroy();
            this.playerRuntime = null;
        });
    }

    /** Opening cinematic; runs while the level is READY, before startLevel. */
    playIntro() {
        return playTownIntro(this);
    }

    onLevelStart() {
        this.playerRuntime?.start();
        this.interactionSystem?.start();

        for (const pirate of this.pirates) {
            pirate.chaseSystem?.start();
        }

        this.projectileSystem?.start();

        this.throwInputEnabled = true;
    }

    update(time, delta) {
        if (
            !this.isLevelStarted ||
            this.isOutcomeEmitted ||
            this.outroPlaying
        ) {
            return;
        }

        this.playerRuntime?.update(delta);
        this.interactionSystem?.update(delta);

        this.enforceMapBounds();
        this.enforceWalkableArea();

        for (const pirate of this.pirates) {
            if (!pirate.isDefeated) {
                pirate.chaseSystem?.update(delta);
            }
        }

        this.projectileSystem?.update(delta);

        this.updatePirateHitFeedback(delta);

        this.updateTownGuidance(time);

        this.updateNavigationDebug(time);

        // Evaluate the final state of this frame.
        this.evaluateLevelOutcome();
    }

    renderVisualPadding(map) {
        // Render-only extension of the existing terrain. Never extend walkable
        // bounds, collision bodies, collectible locations or navigation.
        const ground = map.layers.find(layer => layer.name === "Ground");
        const water = map.layers.find(layer => layer.name === "Water");
        if (!ground || !water) return;

        const atlases = map.tilesets.filter(tileset => tileset.image);
        const batches = new Map();
        let previousPadding = 0;

        const mirror = (value, size) => {
            const period = size * 2;
            const index = ((value % period) + period) % period;
            return index < size ? index : period - 1 - index;
        };

        const extend = () => {
            // Conservative for zoom >= 1 (TownScene uses zoom 1.4).
            const padding = Math.max(
                VISUAL_PADDING,
                Math.ceil(
                    this.scale.width / (2 * map.tilewidth) +
                    this.scale.height / (2 * map.tileheight)
                ) + 3
            );

            if (padding <= previousPadding) return;

            for (let y = -padding; y < map.height + padding; y++) {
                for (let x = -padding; x < map.width + padding; x++) {
                    const alreadyCovered =
                        x >= -previousPadding &&
                        x < map.width + previousPadding &&
                        y >= -previousPadding &&
                        y < map.height + previousPadding;

                    if (alreadyCovered) continue;

                    // Use the map's own edge tiles so the color and texture
                    // match as closely as possible. Do not repeat docks
                    // offshore; sample only the outermost sea columns.
                    const sourceX = x >= map.width
                        ? map.width - 1 - mirror(x - map.width, 2)
                        : x < 0 ? mirror(-x - 1, 2) : x;

                    const sourceY = mirror(y, map.height);
                    const index = sourceY * map.width + sourceX;
                    const fallbackGid = water.data[index] || ground.data[index];
                    const gid = getTownPaddingGid(map, x, y, fallbackGid);
                    if (!gid) continue;

                    const tileset = atlases.findLast(item =>
                        item.firstgid <= gid &&
                        gid < item.firstgid + item.tilecount
                    );
                    if (!tileset) continue;

                    let batch = batches.get(tileset.firstgid);
                    if (!batch) {
                        batch = this.add.blitter(
                            0,
                            0,
                            `town-tileset-${tileset.firstgid}`
                        ).setDepth(-110);
                        batches.set(tileset.firstgid, batch);
                    }

                    const position = this.tileToWorld(map, x, y);
                    batch.create(
                        position.x - map.tilewidth / 2,
                        position.y,
                        gid - tileset.firstgid
                    );
                }
            }

            previousPadding = padding;
        };

        extend();
        this.scale.on("resize", extend);

        this.registerCleanup(() => {
            this.scale.off("resize", extend);
            for (const batch of batches.values()) {
                batch.destroy();
            }
            batches.clear();
        });
    }


    worldToTile(map, worldX, worldY) {
        const offsetX =
            map.height * map.tilewidth / 2;

        const x =
            (worldX - offsetX) / map.tilewidth;

        const y =
            worldY / map.tileheight;

        return {
            x: x + y,
            y: y - x
        };
    }

    enforceMapBounds() {
        const player = this.playerRuntime?.player;
        const map = this.townMap;

        if (!player || !map) return;

        const position = this.worldToTile(
            map,
            player.x,
            player.y
        );

        const margin = 0.5;

        const tileX = Math.max(
            margin,
            Math.min(map.width - margin, position.x)
        );

        const tileY = Math.max(
            margin,
            Math.min(map.height - margin, position.y)
        );

        const isOutside =
            tileX !== position.x ||
            tileY !== position.y;

        if (!isOutside) return;

        const correctedPosition = this.tileToWorld(
            map,
            tileX,
            tileY
        );

        player.body.reset(
            correctedPosition.x,
            correctedPosition.y
        );
    }

    createTownCollisions(map) {
        this.townObstacles = [];

        this.registerCleanup(() => {
            this.townObstacles = [];
        });
        const layer = map.layers.find(
            item => item.name === "Collisions"
        );

        if (!layer) {
            throw new Error("Town collision layer is missing");
        }

        for (const object of layer.objects) {
            const properties = Object.fromEntries(
                (object.properties ?? []).map(
                    property => [
                        property.name,
                        property.value
                    ]
                )
            );

            const width = properties.bodyWidth;
            const height = properties.bodyHeight;

            if (
                !Number.isFinite(width) ||
                !Number.isFinite(height) ||
                width <= 0 ||
                height <= 0
            ) {
                throw new Error(
                    `Invalid collision: ${object.name}`
                );
            }

            const position = this.tileToWorld(
                map,
                object.x / map.tileheight,
                object.y / map.tileheight
            );

            const obstacle = this.add.rectangle(
                position.x,
                position.y - height / 2,
                width,
                height,
                0xff3333,
                SHOW_COLLISIONS ? 0.35 : 0
            );

            if (SHOW_COLLISIONS) {
                obstacle.setStrokeStyle(2, 0xff3333);
            }

            obstacle.setDepth(10000);

            this.physics.add.existing(
                obstacle,
                true
            );

            this.playerRuntime.registerObstacle(
                obstacle
            );
            this.townObstacles.push(obstacle);
        }
    }


    isWalkablePosition(worldX, worldY) {
        const map = this.townMap;

        const position = this.worldToTile(
            map,
            worldX,
            worldY
        );

        const tileX = Math.floor(position.x);
        const tileY = Math.floor(position.y);

        if (
            tileX < 0 ||
            tileX >= map.width ||
            tileY < 0 ||
            tileY >= map.height
        ) {
            return false;
        }

        const index = tileY * map.width + tileX;

        const waterLayer = map.layers.find(
            layer => layer.name === "Water"
        );

        const docksLayer = map.layers.find(
            layer => layer.name === "Docks"
        );

        const isWater = waterLayer.data[index] !== 0;
        const isDock = docksLayer.data[index] !== 0;

        return !isWater || isDock;
    }

    enforceWalkableArea() {
        const player = this.playerRuntime?.player;

        if (!player) return;

        // Also test the edges of the character's feet. Otherwise a player
        // can stand visually in the sea while the center point remains on land.
        const feet = [
            [0, 0], [-13, -7], [13, -7], [-13, 6], [13, 6]
        ];
        const footSafe = feet.every(([dx, dy]) =>
            this.isWalkablePosition(player.x + dx, player.y + dy)
        );

        if (footSafe) {
            this.lastWalkablePosition = {
                x: player.x,
                y: player.y
            };
            return;
        }

        if (!this.lastWalkablePosition) return;

        player.body.reset(
            this.lastWalkablePosition.x,
            this.lastWalkablePosition.y
        );
    }



    createTownPirates(map) {
        const spawnLayer = map.layers.find(
            layer => layer.name === "SpawnPoints"
        );

        const spawn = spawnLayer?.objects.find(
            object => object.name === "Pirate"
        );

        if (!spawn) {
            throw new Error(
                "Town pirate spawn point is missing"
            );
        }

        const routeLayer = map.layers.find(
            layer => layer.name === "EscapeRoute"
        );

        const firstCheckpoint = routeLayer?.objects[0];

        if (!firstCheckpoint) {
            throw new Error(
                "Town escape route is missing"
            );
        }

        const position = this.tileToWorld(
            map,
            spawn.x / map.tileheight,
            spawn.y / map.tileheight
        );

        const firstTarget = this.tileToWorld(
            map,
            firstCheckpoint.x / map.tileheight,
            firstCheckpoint.y / map.tileheight
        );

        const dx = firstTarget.x - position.x;
        const dy = firstTarget.y - position.y;

        const length = Math.hypot(dx, dy);

        if (length === 0) {
            throw new Error(
                "Invalid pirate starting direction"
            );
        }

        const direction = {
            x: dx / length,
            y: dy / length
        };

        createPirateAnimations(this);

        this.pirates = [];

        this.registerCleanup(() => {
            for (const pirate of this.pirates) {
                pirate.sprite?.destroy();
            }

            this.pirates = [];
        });

        for (
            let index = 0;
            index < PIRATE_GROUP_CONFIG.count;
            index++
        ) {

            const row = Math.floor(index / 2);
            const side = index % 2 === 0 ? -1 : 1;

            const forwardOffset =
                row * PIRATE_GROUP_CONFIG.spawnSpacing;

            const lateralOffset =
                side * PIRATE_GROUP_CONFIG.laneOffset;

            const center = {
                x: position.x + direction.x * forwardOffset,
                y: position.y + direction.y * forwardOffset
            };

            let x = center.x - direction.y * lateralOffset;
            let y = center.y + direction.x * lateralOffset;

            // Fall back to the original formation if necessary.
            if (
                !this.townNavigation.isSafePosition(x, y) ||
                this.pirates.some(pirate =>
                    Math.hypot(
                        pirate.sprite.x - x,
                        pirate.sprite.y - y
                    ) < PIRATE_GROUP_CONFIG.separationDistance
                )
            ) {
                const offset =
                    index * PIRATE_GROUP_CONFIG.spawnSpacing;

                x = position.x + direction.x * offset;
                y = position.y + direction.y * offset;
            }

            if (
                !this.townNavigation.isSafePosition(x, y)
            ) {
                throw new Error(
                    `Unsafe pirate spawn position: ${index + 1}`
                );
            }

            const sprite = createPirate(this, x, y);

            this.pirates.push({
                id: `pirate-${index + 1}`,
                sprite,
                chaseSystem: null,
                hitCount: 0,
                hasMap: false,
                isDefeated: false,
                hitFlashRemainingMs: 0
            });
        }
    }

    createNavigation(map) {
        this.townNavigation = createTownNavigation({
            map,

            tileToWorld: (x, y) =>
                this.tileToWorld(map, x, y),

            worldToTile: (x, y) =>
                this.worldToTile(map, x, y),

            isWalkablePosition: (x, y) =>
                this.isWalkablePosition(x, y)
        });

        this.registerCleanup(() => {
            this.townNavigation = null;
        });
    }

    createNavigationDebug() {
        if (!SHOW_NAVIGATION || !import.meta.env.DEV) return;

        this.navigationDebug = this.add.graphics();
        this.navigationDebug.setDepth(20000);

        this.registerCleanup(() => {
            this.navigationDebug?.destroy();
            this.navigationDebug = null;
        });
    }


    createPirateEscapeRoute(escapeRoute, pirateIndex) {
        const side = pirateIndex % 2 === 0 ? -1 : 1;

        const offset =
            side * PIRATE_GROUP_CONFIG.laneOffset;

        return escapeRoute.map((point, index) => {
            const previous =
                escapeRoute[index - 1] ?? point;

            const next =
                escapeRoute[index + 1] ?? point;

            const dx = next.x - previous.x;
            const dy = next.y - previous.y;

            const length = Math.hypot(dx, dy);

            if (length === 0) {
                return { ...point };
            }

            const normalX = -dy / length;
            const normalY = dx / length;

            for (const factor of [1, 0.5]) {
                const candidate = {
                    x: point.x + normalX * offset * factor,
                    y: point.y + normalY * offset * factor
                };

                if (
                    this.townNavigation.isSafePosition(
                        candidate.x,
                        candidate.y
                    ) &&
                    this.townNavigation.isSegmentWalkable(
                        point,
                        candidate
                    )
                ) {
                    return candidate;
                }
            }

            return { ...point };
        });
    }

    createPirateChases() {
        const map = this.townMap;

        const routeLayer = map.layers.find(
            layer => layer.name === "EscapeRoute"
        );

        if (!routeLayer?.objects.length) {
            throw new Error(
                "Town escape route is missing"
            );
        }

        const escapeRoute = routeLayer.objects.map(
            object => this.tileToWorld(
                map,
                object.x / map.tileheight,
                object.y / map.tileheight
            )
        );

        const handlePause = () => {
            for (const pirate of this.pirates) {
                pirate.chaseSystem?.pause();
            }
        };

        const handleResume = () => {
            if (!this.isLevelStarted) return;

            for (const pirate of this.pirates) {
                if (!pirate.isDefeated) {
                    pirate.chaseSystem?.resume();
                }
            }
        };

        this.registerCleanup(() => {
            this.events.off("pause", handlePause);
            this.events.off("resume", handleResume);

            for (const pirate of this.pirates) {
                pirate.chaseSystem?.destroy();
                pirate.chaseSystem = null;
            }
        });


        for (const [index, pirate] of this.pirates.entries()) {
            pirate.chaseSystem =
                createPirateChaseSystem({
                    pirate: pirate.sprite,
                    player: this.playerRuntime.player,
                    navigation: this.townNavigation,

                    escapeRoute: this.createPirateEscapeRoute(
                        escapeRoute,
                        index
                    ),

                    speed: PIRATE_GROUP_CONFIG.speed,

                    separationDistance:
                        PIRATE_GROUP_CONFIG.separationDistance,

                    getNearbyPirates: () =>
                        this.getActivePirates()
                            .filter(item => item !== pirate)
                            .map(item => item.sprite)
                });
        }


        this.events.on("pause", handlePause);
        this.events.on("resume", handleResume);
    }

    createTownInteractions() {
        this.interactionSystem = createInteractionSystem({
            scene: this,
            player: this.playerRuntime.player,
            inputSystem: this.playerRuntime,
            collisionSystem: this.playerRuntime
        });

        const handlePause = () => {
            this.interactionSystem?.pause();
        };

        const handleResume = () => {
            if (this.isLevelStarted) {
                this.interactionSystem?.resume();
            }
        };

        this.events.on("pause", handlePause);
        this.events.on("resume", handleResume);

        this.registerCleanup(() => {
            this.events.off("pause", handlePause);
            this.events.off("resume", handleResume);

            this.interactionSystem = null;
        });
    }


    createTownStones(map) {
        const collectiblesLayer = map.layers.find(
            layer => layer.name === "Collectibles"
        );

        if (!collectiblesLayer) {
            throw new Error(
                "Town collectibles layer is missing"
            );
        }

        this.remainingStones =
            collectiblesLayer.objects.length;

        for (const object of collectiblesLayer.objects) {
            const position = this.tileToWorld(
                map,
                object.x / map.tileheight,
                object.y / map.tileheight
            );

            const stone = this.add.image(
                position.x,
                position.y,
                STONE_TEXTURE_KEY
            );

            stone.setDisplaySize(
                STONE_DISPLAY_SIZE,
                STONE_DISPLAY_SIZE
            );

            stone.setDepth(position.y);

            this.physics.add.existing(stone, true);

            stone.body.setSize(
                STONE_PICKUP_SIZE,
                STONE_PICKUP_SIZE
            );

            this.interactionSystem.register({
                id: `stone-${object.id}`,
                target: stone,
                mode: "AUTO",

                isAvailable: () =>
                    this.isLevelStarted &&
                    !this.isOutcomeEmitted &&
                    stone.active,

                onInteract: () => {
                    if (
                        !this.isLevelStarted ||
                        this.isOutcomeEmitted ||
                        !stone.active
                    ) {
                        return;
                    }

                    this.stones += 1;
                    this.remainingStones -= 1;

                    stone.body.enable = false;
                    stone.setActive(false);
                    stone.setVisible(false);

                    this.metricSystem?.setMetric("stones", this.stones);

                    if (import.meta.env.DEV) {
                        console.log("Stone collected", {
                            inventory: this.stones,
                            remainingStones:
                                this.remainingStones
                        });
                    }
                }
            });
        }
    }


    createTownProjectileSystem() {
        this.projectileSystem =
            createProjectileSystem({
                scene: this
            });

        const handlePause = () => {
            this.projectileSystem?.pause();
        };

        const handleResume = () => {
            if (this.isLevelStarted) {
                this.projectileSystem?.resume();
            }
        };

        this.events.on("pause", handlePause);
        this.events.on("resume", handleResume);

        this.registerCleanup(() => {
            this.events.off("pause", handlePause);
            this.events.off("resume", handleResume);

            this.projectileSystem?.destroy();
            this.projectileSystem = null;
        });
    }

    createTownThrowInput() {
        this.throwInputEnabled = false;

        const throwKey = this.input.keyboard.addKey(
            "R",
            false,
            false
        );

        const handleThrow = (key, event) => {
            if (event?.repeat) return;

            const target = event?.target;

            if (
                target?.matches?.(
                    "input, textarea, select, button"
                ) ||
                target?.isContentEditable
            ) {
                return;
            }

            const direction =
                this.getPlayerThrowDirection();

            if (!direction) return;

            this.throwStone(direction);
        };

        const handlePause = () => {
            this.throwInputEnabled = false;
            throwKey.reset();
        };

        const handleResume = () => {
            throwKey.reset();

            this.throwInputEnabled =
                this.isLevelStarted &&
                !this.isOutcomeEmitted;
        };

        throwKey.on("down", handleThrow);

        this.events.on("pause", handlePause);
        this.events.on("resume", handleResume);

        this.registerCleanup(() => {
            this.throwInputEnabled = false;

            throwKey.off("down", handleThrow);
            throwKey.reset();

            this.events.off("pause", handlePause);
            this.events.off("resume", handleResume);
        });
    }


    getPlayerThrowDirection() {
        return (
            this.playerRuntime?.getMovementDirection()
            ?? null
        );
    }

    getActivePirates() {
        return this.pirates.filter(pirate =>
            pirate.sprite?.active &&
            !pirate.isDefeated &&
            pirate.chaseSystem &&
            !pirate.chaseSystem.hasEscaped()
        );
    }

    throwStone(direction) {
        if (
            this.isOutcomeEmitted ||
            !this.isLevelStarted ||
            !this.throwInputEnabled ||
            this.stones <= 0 ||
            !this.projectileSystem
        ) {
            return false;
        }

        const targets = this.getActivePirates()
            .map(pirate => pirate.sprite);

        if (targets.length === 0) {
            return false;
        }

        const player = this.playerRuntime?.player;

        if (!player?.active || !player.body) {
            return false;
        }

        if (
            !Number.isFinite(direction?.x) ||
            !Number.isFinite(direction?.y) ||
            Math.hypot(direction.x, direction.y) === 0
        ) {
            return false;
        }

        const origin = player.body.center;

        const projectile = this.projectileSystem.spawn({
            x: origin.x,
            y: origin.y,

            textureKey: STONE_TEXTURE_KEY,

            direction,

            ...STONE_THROW_CONFIG,

            targets,

            obstacles: this.townObstacles,

            onHit: ({ target }) => {
                this.handleStoneHit(target);
            }
        });

        if (!projectile) {
            return false;
        }

        this.stones -= 1;
        this.metricSystem?.setMetric("stones", this.stones);

        if (import.meta.env.DEV) {
            console.log(
                "Stone thrown. Inventory:",
                this.stones
            );
        }

        return true;
    }

    handleStoneHit(target) {
        if (
            this.isOutcomeEmitted ||
            !this.isLevelStarted ||
            !this.throwInputEnabled ||
            !target?.active
        ) {
            return false;
        }

        const pirate = this.getActivePirates()
            .find(item => item.sprite === target);

        if (!pirate) {
            return false;
        }

        if (
            pirate.isDefeated ||
            pirate.hitCount >= STONE_HIT_CONFIG.hitsToDefeat
        ) {
            return false;
        }

        pirate.hitCount += 1;

        if (pirate.hitCount === 1) {
            // First hit: score and temporary slowdown.
            this.score += STONE_HIT_CONFIG.firstHitScore;
            this.metricSystem?.setMetric("score", this.score);

            pirate.chaseSystem.applySlowdown(
                STONE_HIT_CONFIG.speedMultiplier,
                STONE_HIT_CONFIG.slowdownDurationMs
            );

            pirate.sprite.setTint(
                STONE_HIT_CONFIG.flashColor
            );

            pirate.hitFlashRemainingMs =
                STONE_HIT_CONFIG.flashDurationMs;
            if (pirate.hasMap) {
                this.dropMap(pirate);
            }

        } else if (
            pirate.hitCount === STONE_HIT_CONFIG.hitsToDefeat
        ) {
            // Second hit: score and permanent defeat.
            this.score += STONE_HIT_CONFIG.secondHitScore;
            this.metricSystem?.setMetric("score", this.score);

            this.defeatPirate(pirate);
        }

        if (import.meta.env.DEV) {
            console.log("Pirate hit!", {
                pirateId: pirate.id,
                hitCount: pirate.hitCount,
                isDefeated: pirate.isDefeated,
                score: this.score,
                stones: this.stones
            });
        }

        return true;
    }

    dropMap(pirate) {
        if (
            this.mapDropped ||
            this.mapCollected ||
            !pirate?.hasMap ||
            !pirate.sprite?.active
        ) {
            return false;
        }

        if (!this.textures.exists(MAP_TEXTURE_KEY)) {
            console.error("Map texture is missing");
            return false;
        }

        const x = pirate.sprite.x;
        const y = pirate.sprite.y;

        const droppedMap = this.add.image(
            x,
            y,
            MAP_TEXTURE_KEY
        );

        droppedMap.setDisplaySize(
            MAP_COLLECTIBLE_CONFIG.displaySize,
            MAP_COLLECTIBLE_CONFIG.displaySize
        );

        droppedMap.setDepth(19000);
        droppedMap.setVisible(true);
        droppedMap.setAlpha(1);

        this.physics.add.existing(droppedMap, true);

        droppedMap.body.setSize(
            MAP_COLLECTIBLE_CONFIG.bodySize,
            MAP_COLLECTIBLE_CONFIG.bodySize
        );

        this.droppedMap = droppedMap;

        try {
            this.interactionSystem.register({
                id: MAP_COLLECTIBLE_CONFIG.interactionId,
                target: droppedMap,
                mode: "AUTO",

                isAvailable: () =>
                    this.isLevelStarted &&
                    !this.isOutcomeEmitted &&
                    this.mapDropped &&
                    !this.mapCollected &&
                    droppedMap.active,

                onInteract: () => {
                    this.collectDroppedMap();
                }
            });
        } catch (error) {
            droppedMap.destroy();
            this.droppedMap = null;
            console.error("Map registration failed", error);
            throw error;
        }

        this.mapDropped = true;
        pirate.hasMap = false;

        eventBus.emit(GAME_EVENTS.FAULT_CREATED, {
            levelId: this.levelId,
            attemptId: this.attemptId,
            data: {
                faultId: MAP_DROPPED_ALERT_ID,
                faultType: "MAP_DROPPED",
                message: "The map has dropped!"
            }
        });

        if (import.meta.env.DEV) {
            console.log("Map dropped", {
                pirateId: pirate.id,
                x,
                y,
                texture: droppedMap.texture.key,
                visible: droppedMap.visible,
                active: droppedMap.active,
                depth: droppedMap.depth
            });
        }

        return true;
    }

    collectDroppedMap() {
        if (
            this.isOutcomeEmitted ||
            !this.isLevelStarted ||
            !this.mapDropped ||
            this.mapCollected ||
            !this.droppedMap?.active
        ) {
            return false;
        }

        this.mapCollected = true;

        this.droppedMap.body.enable = false;
        this.droppedMap.setActive(false);
        this.droppedMap.setVisible(false);
        eventBus.emit(GAME_EVENTS.FAULT_RESOLVED, {
            levelId: this.levelId,
            attemptId: this.attemptId,
            data: {
                faultId: MAP_DROPPED_ALERT_ID
            }
        });
        if (import.meta.env.DEV) {
            console.log("Map collected!", {
                score: this.score,
                stones: this.stones,
                mapCollected: this.mapCollected
            });
        }

        return true;
    }


    defeatPirate(pirate) {
        if (
            !pirate ||
            pirate.isDefeated ||
            !pirate.sprite?.active
        ) {
            return false;
        }

        pirate.isDefeated = true;
        pirate.hitFlashRemainingMs = 0;

        // Permanently stop the chase.
        pirate.chaseSystem?.destroy();

        const sprite = pirate.sprite;

        // Stop movement and animation.
        sprite.setVelocity(0, 0);
        sprite.anims.stop();

        // Disable physics but keep the sprite visible.
        sprite.disableBody(false, false);

        // Temporary defeated appearance.
        sprite.clearTint();
        sprite.setTint(0x777777);
        sprite.setAngle(90);
        sprite.setAlpha(0.85);

        sprite.setDepth(sprite.y);

        if (import.meta.env.DEV) {
            console.log("Pirate defeated:", pirate.id);
        }

        return true;
    }


    updateNavigationDebug(time) {
        if (!this.navigationDebug) return;
        if (!this.townNavigation) return;

        if (
            this.lastNavigationDebugTime != null &&
            time - this.lastNavigationDebugTime < 250
        ) {
            return;
        }

        this.lastNavigationDebugTime = time;

        const graphics = this.navigationDebug;

        graphics.clear();

        const colors = [
            0xffdd44,
            0x44ddff,
            0xff8844,
            0x88ff44
        ];

        for (const pirate of this.getActivePirates()) {
            const index = this.pirates.indexOf(pirate);

            const color =
                colors[index % colors.length];

            const path = [
                {
                    x: pirate.sprite.x,
                    y: pirate.sprite.y
                },
                ...pirate.chaseSystem.getPath()
            ];

            graphics.lineStyle(2, color, 0.8);

            graphics.beginPath();

            graphics.moveTo(
                path[0].x,
                path[0].y
            );

            for (const point of path) {
                graphics.lineTo(
                    point.x,
                    point.y
                );
            }

            graphics.strokePath();

            graphics.fillStyle(color, 1);

            for (const point of path) {
                graphics.fillCircle(
                    point.x,
                    point.y,
                    3
                );
            }
        }
    }


    updatePirateHitFeedback(deltaMs) {
        for (const pirate of this.pirates) {
            if (
                !pirate.sprite?.active ||
                pirate.hitFlashRemainingMs <= 0
            ) {
                continue;
            }

            pirate.hitFlashRemainingMs = Math.max(
                0,
                pirate.hitFlashRemainingMs - deltaMs
            );

            if (pirate.hitFlashRemainingMs === 0) {
                pirate.sprite.clearTint();
            }
        }
    }


    evaluateLevelOutcome() {
        if (
            !this.isLevelStarted ||
            this.isOutcomeEmitted
        ) {
            return;
        }

        const hasRequiredScore =
            this.score >= TOWN_WIN_CONFIG.minimumScore;

        // Victory takes priority over failure.
        if (this.mapCollected && hasRequiredScore) {
            this.completeTownLevel();
            return;
        }

        // The map carrier escaped with the map.
        const carrierEscaped = this.pirates.some(
            pirate =>
                pirate.hasMap &&
                pirate.chaseSystem?.hasEscaped()
        );

        if (carrierEscaped) {
            this.failTownLevel("PIRATES_ESCAPED");
            return;
        }

        // The player only needs to collect the dropped map.
        const canWinByCollectingMap =
            this.mapDropped &&
            !this.mapCollected &&
            hasRequiredScore;

        if (canWinByCollectingMap) {
            return;
        }

        const activePirates =
            this.getActivePirates().length;

        // No remaining pirates to hit.
        if (activePirates === 0) {
            const hasEscapedPirates = this.pirates.some(
                pirate => pirate.chaseSystem?.hasEscaped()
            );

            this.failTownLevel(
                hasEscapedPirates
                    ? "PIRATES_ESCAPED"
                    : "UNKNOWN"
            );

            return;
        }

        const activeProjectiles =
            this.projectileSystem?.getActiveCount() ?? 0;

        const noStonesRemaining =
            this.stones === 0 &&
            this.remainingStones === 0 &&
            activeProjectiles === 0;

        // No remaining way to gain score or drop the map.
        if (noStonesRemaining) {
            this.failTownLevel("UNKNOWN");
        }
    }


    completeTownLevel() {
        if (
            !this.isLevelStarted ||
            this.isOutcomeEmitted ||
            !this.mapCollected ||
            this.score < TOWN_WIN_CONFIG.minimumScore
        ) {
            return false;
        }

        if (this.outroPlaying) return false;

        this.outroPlaying = true;
        this.throwInputEnabled = false;

        if (import.meta.env.DEV) {
            console.log("Town level completed", {
                score: this.score,
                stones: this.stones,
                mapCollected: this.mapCollected
            });
        }

        // The result is fixed now; it is reported after the ending has played.
        const result = {
            metrics: {
                score: this.score,
                stones: this.stones
            }
        };

        void this.finishTownLevel(result);

        return true;
    }

    async finishTownLevel(result) {
        this.freezeChase();

        try {
            if (!await playTownOutro(this)) return;
        } catch (error) {
            // A broken cinematic must never cost the player the win.
            console.error("Town outro failed", error);
        }

        this.emitGameEvent(GAME_EVENTS.LEVEL_COMPLETED, { result });
    }

    freezeChase() {
        this.playerRuntime?.pause();
        this.playerRuntime?.player?.setVelocity(0, 0);
        this.interactionSystem?.pause();
        this.projectileSystem?.pause();

        for (const pirate of this.pirates) {
            pirate.chaseSystem?.pause();
            pirate.sprite?.setVelocity?.(0, 0);
            pirate.sprite?.anims?.pause();
        }
    }

    failTownLevel(reason) {
        if (
            !this.isLevelStarted ||
            this.isOutcomeEmitted
        ) {
            return false;
        }

        this.throwInputEnabled = false;

        if (import.meta.env.DEV) {
            console.log("Town level failed", {
                reason,
                score: this.score,
                stones: this.stones,
                remainingStones: this.remainingStones,
                mapCollected: this.mapCollected
            });
        }

        this.emitGameEvent(
            GAME_EVENTS.LEVEL_FAILED,
            {
                reason
            }
        );

        return true;
    }


    assignMapCarrier() {
        if (this.pirates.length === 0) {
            throw new Error("No pirates available");
        }

        const carrierIndex = Math.floor(
            Math.random() * this.pirates.length
        );

        for (const [index, pirate] of this.pirates.entries()) {
            pirate.hasMap = index === carrierIndex;
        }

        if (import.meta.env.DEV) {
            console.log(
                "Map carrier:",
                this.pirates[carrierIndex].id
            );
        }
    }

}
