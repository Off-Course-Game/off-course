import { createInteractionSystem } from "../systems/interactionSystem.js";
import { GAME_EVENTS } from "../config/gameEvents.js";
import { eventBus } from "../utils/eventBus.js";
import { CAVE_EVENTS } from "../config/caveEvents.js";

const COLLECTION_MESSAGES = {
    torch: "Some flames are never truly forgotten.",

    hammer: "A familiar weight in my hand.",

    compass: "Funny how some things always find their way back.",

    flag: "I was hoping never to see these colors again."
};

const INSPECTION_MESSAGES = {
    well: "Too dark to see the bottom. Perhaps there's a light to the north, slightly west.",

    bell: "No one answered. Try the old workshop to the south.",

    hives: "Treasure? No. Hundreds of angry bees? Absolutely.",

    pots: "A broken pot... Perhaps the supplies to the southeast are worth searching.",

    tent: "Someone left in a hurry. Their tracks lead light to the southeast toward the ruins.",

    campfire: "Cold ashes. Even pirates know when to call it a day.",

    apiaryTimber: "This timber must have come from the old camp to the north, slightly east.",

    workshopBarrel: "Empty. A tragedy for pirates everywhere.",

    workshopTimber: "The old ruins lie west of here. Find a way across the mountain.",

    bones: "Apparently, the last adventurer forgot to read the clues.",

    standingStone: "The stone is warm. Something is burning just to the west.",

    supplyCrate: "Empty. Whoever got here first was better at looting than I am."
};

const PILLAR_SOLUTION = {
    "pillar-seed": "torch",
    "pillar-sprout": "hammer",
    "pillar-sapling": "compass",
    "pillar-tree": "flag"
};

const MESSAGE_DURATION = 4500;

function findDecoration(map, sprites, asset, anchor, maxDistance = 120) {
    let closest = null;
    let closestDistance = maxDistance;

    map.decor.forEach(([key, x, y, width, height], index) => {
        if (key !== asset) return;

        const distance = Math.hypot(
            x + width / 2 - anchor.x,
            y + height - anchor.y
        );

        if (distance < closestDistance) {
            closestDistance = distance;
            closest = sprites[index];
        }
    });

    return closest;
}

export function createForestInteractions(
    scene,
    map,
    playerRuntime,
    decorSprites
) {
    const collectedItems = new Set();
    let selectedItem = null;

    const placedItems = new Map();
    let openingGate = false;

    function publishInventory() {
        eventBus.emit(CAVE_EVENTS.INVENTORY_CHANGED, {
            levelId: scene.levelId,
            attemptId: scene.attemptId,
            data: {
                items: [...collectedItems],
                selectedItem,
                placedItems: [...placedItems.values()]
                    .map(placement => placement.item)
            }
        });
    }

    const collectibles = Object.entries(map.anchors)
        .filter(([, anchor]) => anchor.action === "collect");

    const totalItems = collectibles.length;

    const notice = scene.add.text(0, 0, "", {
        fontSize: "18px",
        color: "#ffdc88",
        backgroundColor: "#14251d",
        padding: { x: 8, y: 5 },
        wordWrap: { width: 300 },
        align: "center"
    })
        .setOrigin(0.5, 1)
        .setDepth(100003)
        .setVisible(false);

    let noticeTimer = null;

    function showNotice(anchor, message, duration = MESSAGE_DURATION) {
        noticeTimer?.remove(false);

        notice
            .setPosition(anchor.x, anchor.y - 90)
            .setText(message)
            .setVisible(true);

        noticeTimer = scene.time.delayedCall(duration, () => {
            notice.setVisible(false);
            noticeTimer = null;
        });
    }
    function hasCorrectPlacement() {
        return Object.entries(PILLAR_SOLUTION).every(
            ([id, item]) => placedItems.get(id)?.item === item
        );
    }

    function openGate() {
        if (openingGate) return;

        const leftIndex = map.decor.findIndex(
            ([asset]) => asset === "gate0"
        );

        const rightIndex = map.decor.findIndex(
            ([asset]) => asset === "gate1"
        );

        const leftDoor = decorSprites[leftIndex];
        const rightDoor = decorSprites[rightIndex];

        if (!leftDoor || !rightDoor) {
            console.error("Gate sprites not found");
            return;
        }

        openingGate = true;

        playerRuntime.pause();
        interactions.pause();

        scene.tweens.add({
            targets: leftDoor,
            x: leftDoor.x - 18,
            duration: 450,
            ease: "Sine.easeInOut"
        });

        scene.tweens.add({
            targets: rightDoor,
            x: rightDoor.x + 18,
            duration: 450,
            ease: "Sine.easeInOut",

            onComplete: () => {
                scene.emitGameEvent(
                    GAME_EVENTS.LEVEL_COMPLETED,
                    {
                        result: {
                            metrics: {
                                puzzlesSolved: 4,
                                puzzleProgress: 100,
                                treasureReady: true
                            }
                        }
                    }
                );
            }
        });
    }

    function interactWithPillar(id, anchor) {
        if (openingGate) return;
        const existing = placedItems.get(id);

        if (existing) {
            existing.sprite.destroy();
            placedItems.delete(id);

            publishInventory();

            return;
        }

        if (!selectedItem) {
            showNotice(
                anchor,
                "The memories are correct, but something is out of order.",
                3000
            );
            return;
        }

        const item = selectedItem;

        const source = findDecoration(
            map,
            decorSprites,
            item,
            map.anchors[item]
        );

        if (!source) return;

        const sprite = scene.add.image(
            anchor.x,
            anchor.y - 90,
            source.texture.key
        )
            .setOrigin(0.5, 1)
            .setDepth(anchor.y + 0.2);

        sprite.setScale(
            Math.min(42 / sprite.width, 42 / sprite.height)
        );

        placedItems.set(id, {
            item,
            sprite
        });

        selectedItem = null;

        publishInventory();
        if (hasCorrectPlacement()) {
            openGate();
        } else if (
            placedItems.size === Object.keys(PILLAR_SOLUTION).length
        ) {
            showNotice(
                anchor,
                "The memories are correct, but something is out of order."
            );
        }
    }

    const interactions = createInteractionSystem({
        scene,
        player: playerRuntime.player,
        inputSystem: playerRuntime,
        collisionSystem: playerRuntime,

        emitInteractionAvailable: (data) => {
            scene.emitGameEvent(
                GAME_EVENTS.INTERACTION_AVAILABLE,
                data
            );
        }
    });
    for (const [name, anchor] of collectibles) {
        const sprite = findDecoration(
            map,
            decorSprites,
            anchor.key,
            anchor
        );

        if (!sprite) {
            throw new Error(`Collectible sprite not found: ${name}`);
        }

        const target = scene.add.rectangle(
            anchor.x,
            anchor.y,
            110,
            100
        ).setVisible(false);

        scene.physics.add.existing(target, true);

        interactions.register({
            id: name,
            target,
            mode: "MANUAL",
            prompt: null,

            isAvailable: () => !collectedItems.has(name),

            onInteract: () => {
                collectedItems.add(name);
                publishInventory();

                sprite.setVisible(false);
                target.body.enable = false;

                if (name === "torch") {
                    findDecoration(
                        map,
                        decorSprites,
                        "ember",
                        anchor,
                        20
                    )?.setVisible(false);
                }

                showNotice(
                    anchor,
                    `${COLLECTION_MESSAGES[name]}\n${collectedItems.size}/${totalItems}`
                );
            }
        });
    }

    for (const [name, anchor] of Object.entries(map.anchors)) {
        if (anchor.action !== "inspect") continue;

        if (!INSPECTION_MESSAGES[name]) continue;

        const target = scene.add.rectangle(
            anchor.x,
            anchor.y,
            110,
            100
        ).setVisible(false);

        scene.physics.add.existing(target, true);

        interactions.register({
            id: name,
            target,
            mode: "MANUAL",
            prompt: null,

            isAvailable: () => true,

            onInteract: () => {
                showNotice(
                    anchor,
                    INSPECTION_MESSAGES[name]
                );

                scene.time.delayedCall(0, () => {
                    interactions.reset(name);
                });
            }
        });
    }

    for (const id of Object.keys(PILLAR_SOLUTION)) {
        const anchor = map.anchors[id];

        const target = scene.add.rectangle(
            anchor.x,
            anchor.y + 15,
            76,
            88
        ).setVisible(false);

        scene.physics.add.existing(target, true);

        interactions.register({
            id,
            target,
            mode: "MANUAL",
            prompt: null,

            isAvailable: () => true,

            onInteract: () => {
                interactWithPillar(id, anchor);

                scene.time.delayedCall(0, () => {
                    interactions.reset(id);
                });
            }
        });
    }

    scene.events.on("pause", interactions.pause);
    scene.events.on("resume", interactions.resume);

    scene.registerCleanup(() => {
        scene.events.off("pause", interactions.pause);
        scene.events.off("resume", interactions.resume);
        noticeTimer?.remove(false);
    });

    publishInventory();

    function selectItem(item) {
        if (openingGate) return false;
        if (
            !collectedItems.has(item) ||
            [...placedItems.values()].some(
                placement => placement.item === item
            )
        ) {
            return false;
        }

        selectedItem = selectedItem === item ? null : item;

        publishInventory();

        return true;
    }
    return {
        start: interactions.start,
        update: interactions.update,

        getCollectedItems: () => [...collectedItems],

        hasAllItems: () => collectedItems.size === totalItems,

        selectItem,
        getSelectedItem: () => selectedItem,

        hasCorrectPlacement,
    };
}