import { loadPlayerAssets } from "../utils/playerAssets.js";
import { createPlayerRuntime } from "../systems/playerRuntime.js";
import { BaseScene } from "./BaseScene.js";

const MAP_KEY = "town-map";
const MAP_URL = "/assets/maps/town/town.json";
const VISUAL_PADDING = 10;
const SHOW_COLLISIONS = false;

export class TownScene extends BaseScene {
    constructor() {
        super("TownScene");

        this.playerRuntime = null;
        this.townMap = null;
        this.lastWalkablePosition = null;
    }

    preload() {
        loadPlayerAssets(this);
        this.load.json(MAP_KEY, MAP_URL);

        // Load the assets referenced by the Tiled map.
        this.load.once(`filecomplete-json-${MAP_KEY}`, () => {
            const map = this.cache.json.get(MAP_KEY);

            this.loadTownAssets(map);
        });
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
            relativePath,
            new URL(MAP_URL, window.location.origin)
        ).pathname;
    }



    create() {
        const map = this.cache.json.get(MAP_KEY);

        this.townMap = map;

        this.renderVisualPadding(map);
        this.renderGround(map);
        this.renderEnvironment(map);

        this.createTownPlayer(map);
        this.createTownCollisions(map);

        this.configureCamera(map);

        this.markReady();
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
                allowRunning: true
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


    onLevelStart() {
        this.playerRuntime?.start();
    }

    update(time, delta) {
        if (!this.isLevelStarted) return;

        this.playerRuntime?.update(delta);

        this.enforceMapBounds();
        this.enforceWalkableArea();
    }


    renderVisualPadding(map) {
        for (
            let tileY = -VISUAL_PADDING;
            tileY < map.height + VISUAL_PADDING;
            tileY++
        ) {
            for (
                let tileX = -VISUAL_PADDING;
                tileX < map.width + VISUAL_PADDING;
                tileX++
            ) {
                const isInsideMap =
                    tileX >= 0 &&
                    tileX < map.width &&
                    tileY >= 0 &&
                    tileY < map.height;

                if (isInsideMap) {
                    continue;
                }

                const position = this.tileToWorld(
                    map,
                    tileX,
                    tileY
                );

                // Continue the existing coastline.
                const isWater = tileX >= 36;

                const frame = isWater
                    ? Math.abs(tileX + tileY) % 2
                    : 3;

                this.add.image(
                    position.x,
                    position.y,
                    "town-tileset-73",
                    frame
                )
                    .setOrigin(0.5, 0)
                    .setDepth(-110);
            }
        }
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

        if (this.isWalkablePosition(player.x, player.y)) {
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

}
