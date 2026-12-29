import { createDirector } from "./createDirector.js";
import { worldCaption } from "./worldCaption.js";

// Same order as screen angles, starting east and turning clockwise.
const HEADINGS = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
const GAME_ZOOM = 1.4;

// Offsets from the player's spawn point; the burning house stands to the east.
const HOUSE_DOOR = { x: 165, y: 20 };
const GATHER_SPOTS = [
    { x: 62, y: -18 }, // the map carrier
    { x: 120, y: -55 },
    { x: 105, y: 45 },
    { x: 170, y: -5 }
];
// The merchant ship that townVisualsV11 moors beyond the eastern quay.
const HARBOR_SHIP_TILE = { x: 43.1, y: 14.8 };

export function headingBetween(from, to) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    return HEADINGS[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
}

function lookAt(director, camera, point, zoom, duration) {
    const view = {
        x: camera.midPoint.x,
        y: camera.midPoint.y,
        zoom: camera.zoom
    };

    return director.tween({
        targets: view,
        x: point.x,
        y: point.y,
        zoom,
        duration,
        ease: "Sine.easeInOut",
        onUpdate: () => {
            camera.setZoom(view.zoom);
            camera.centerOn(view.x, view.y);
        }
    });
}

function runTo(director, pirate, target, speed) {
    const sprite = pirate.sprite;
    const distance = Math.hypot(target.x - sprite.x, target.y - sprite.y);
    const heading = headingBetween(sprite, target);

    sprite.play(`pirate-run-${heading}`, true);

    return director.tween({
        targets: sprite,
        x: target.x,
        y: target.y,
        duration: Math.max(300, (distance / speed) * 1000),
        onUpdate: () => sprite.setDepth(sprite.y)
    });
}

function addFireAndSmoke(scene, director, house) {
    if (!scene.textures.exists("cinematic-smoke")) {
        const brush = scene.make.graphics({ x: 0, y: 0 }, false);
        for (let radius = 32; radius > 0; radius -= 2) {
            brush.fillStyle(0x2b2624, 0.07);
            brush.fillCircle(32, 32, radius);
        }
        brush.generateTexture("cinematic-smoke", 64, 64);
        brush.destroy();
    }

    const roof = { x: house.x - 20, y: house.y - 340 };

    for (let index = 0; index < 14; index++) {
        const smoke = director.prop(
            scene.add.image(roof.x + (index % 5) * 22, roof.y, "cinematic-smoke")
                .setDepth(18000)
                .setAlpha(0)
        );
        scene.tweens.add({
            targets: smoke,
            x: smoke.x - 90 - (index % 3) * 30,
            y: roof.y - 210,
            scale: { from: 0.6, to: 2.6 },
            alpha: { from: 0.85, to: 0 },
            duration: 2600,
            delay: index * 190,
            repeat: -1
        });
    }

    for (let index = 0; index < 22; index++) {
        const ember = director.prop(
            scene.add.image(
                house.x - 80 + ((index * 47) % 170),
                house.y - 250 - ((index * 29) % 90),
                "town-v11-ember"
            ).setDepth(18001).setBlendMode("ADD").setAlpha(0)
        );
        scene.tweens.add({
            targets: ember,
            x: ember.x + ((index % 2) * 70 - 35),
            y: ember.y - 130,
            alpha: { from: 1, to: 0 },
            duration: 1000 + (index % 4) * 260,
            delay: (index % 11) * 130,
            repeat: -1
        });
    }

    const glow = director.prop(
        scene.add.image(house.x, house.y - 270, "town-v11-fire-glow")
            .setDisplaySize(520, 420)
            .setDepth(17999)
            .setBlendMode("ADD")
            .setAlpha(0.25)
    );
    scene.tweens.add({
        targets: glow,
        alpha: 0.6,
        duration: 170,
        yoyo: true,
        repeat: -1
    });
}

/** Opening: the house burns, the map is torn, the pirates run to their marks. */
export async function playTownIntro(scene) {
    const director = createDirector(scene);
    const camera = scene.cameras.main;
    const player = scene.playerRuntime.player;
    const home = { x: player.x, y: player.y };
    const house = scene.tileToWorld(scene.townMap, 6.9, 29);
    const door = { x: home.x + HOUSE_DOOR.x, y: home.y + HOUSE_DOOR.y };

    // The carrier takes the first gathering spot.
    const gang = [...scene.pirates].sort((a, b) => b.hasMap - a.hasMap);
    const marks = gang.map(({ sprite }) => ({ x: sprite.x, y: sprite.y }));

    try {
        camera.stopFollow();
        camera.setZoom(1.05);
        camera.centerOn(house.x - 60, house.y - 230);

        for (const { sprite } of gang) {
            sprite.setPosition(door.x, door.y).setDepth(door.y).setAlpha(0);
        }

        addFireAndSmoke(scene, director, house);
        player.play("player-idle-E", true);

        // `inWorld` captions are drawn in the level; the overlay only reads them out.
        let text = "Your father's house is burning.";
        director.publish({ caption: text, inWorld: true });
        const omen = worldCaption(scene, director, text, {
            at: () => ({ x: house.x - 340, y: house.y - 250 })
        });
        await lookAt(director, camera, { x: house.x - 90, y: house.y - 200 }, 1.2, 2600);

        omen?.destroy();
        text = "Got the map! Move!";
        director.publish({ caption: text, inWorld: true });
        const carrier = gang[0].sprite;
        const shout = worldCaption(scene, director, text, {
            speech: true,
            at: () => ({ x: carrier.x, y: carrier.y - 88 })
        });
        lookAt(director, camera, { x: home.x + 80, y: home.y - 40 }, 1.9, 1400);

        const arrivals = gang.map(async (pirate, index) => {
            const spot = GATHER_SPOTS[index % GATHER_SPOTS.length];
            await director.wait(index * 160);
            if (director.skipped) return;
            pirate.sprite.setAlpha(1);
            await runTo(
                director,
                pirate,
                { x: home.x + spot.x, y: home.y + spot.y },
                170
            );
            if (director.skipped) return;
            pirate.sprite.play(`pirate-idle-${headingBetween(pirate.sprite, home)}`, true);
        });
        await Promise.all(arrivals);

        // Space or a click tears it early; otherwise it rips on its own.
        await lookAt(director, camera, { x: home.x + 80, y: home.y - 132 }, 1.9, 500);
        shout?.destroy();
        director.publish({ map: "tug", caption: "", inWorld: true });
        await director.task(done => {
            const timer = scene.time.delayedCall(1800, done);
            director.onGrab = done;
            return () => {
                director.onGrab = null;
                timer.remove(false);
            };
        });

        director.publish({ map: "torn", caption: "Half of it is still yours.", inWorld: false });
        if (!director.skipped) camera.shake(220, 0.006);
        await director.wait(1900);

        text = "Get the other half back.";
        director.publish({ map: null, caption: text, inWorld: true });
        worldCaption(scene, director, text, {
            speech: true,
            at: () => ({ x: player.x, y: player.y - 88 })
        });
        const escape = gang.map((pirate, index) =>
            runTo(director, pirate, marks[index], 190)
        );
        await lookAt(director, camera, { x: home.x, y: home.y - 190 }, 1.5, 900);
        await Promise.all(escape);
        await lookAt(director, camera, home, GAME_ZOOM, 900);
    } finally {
        if (!director.aborted) {
            // Gameplay starts from exactly the positions the level defines.
            gang.forEach((pirate, index) => {
                const { x, y } = marks[index];
                pirate.sprite.body.reset(x, y);
                pirate.sprite.setAlpha(1).setDepth(y);
                pirate.sprite.play("pirate-idle-S", true);
                pirate.sprite.anims.pause();
            });
            player.play("player-idle-S", true);
            camera.setZoom(GAME_ZOOM);
            camera.centerOn(home.x, home.y);
            camera.startFollow(player, false, 0.1, 0.1);
        }
        director.finish();
    }
}

/** Ending: the halves meet and a trail runs across town to the harbour. */
export async function playTownOutro(scene) {
    const director = createDirector(scene);
    const camera = scene.cameras.main;
    const player = scene.playerRuntime.player;
    const start = { x: player.x, y: player.y };
    const shipFoot = scene.tileToWorld(
        scene.townMap,
        HARBOR_SHIP_TILE.x,
        HARBOR_SHIP_TILE.y
    );
    const end = { x: shipFoot.x - 40, y: shipFoot.y - 90 };
    const bend = {
        x: (start.x + end.x) / 2,
        y: Math.min(start.y, end.y) - 320
    };

    const pointOnTrail = t => ({
        x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * bend.x + t ** 2 * end.x,
        y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * bend.y + t ** 2 * end.y
    });

    let follow = null;

    try {
        camera.stopFollow();
        player.play("player-idle-S", true);

        director.publish({ map: "join", caption: "The two halves meet.", inWorld: false });
        await lookAt(director, camera, { x: start.x, y: start.y - 122 }, 2.1, 1200);
        await director.wait(1800);

        director.publish({
            map: null,
            caption: "The trail leads to the sea.",
            inWorld: true
        });

        const trail = director.prop(scene.add.graphics().setDepth(20500));
        let progress = 0;
        let drawn = 0;
        let boost = 0;

        await lookAt(director, camera, start, 1.2, 600);
        // The words travel with the tip of the trail.
        const guide = worldCaption(scene, director, "The trail leads to the sea.", {
            at: () => {
                const tip = pointOnTrail(progress);
                return { x: tip.x, y: tip.y - 90 };
            }
        });

        await director.task(done => {
            director.onMove = () => { boost = 1; };
            follow = (time, delta) => {
                // The mouse speeds the trail up; it still arrives on its own.
                progress = Math.min(1, progress + (delta / 1000) * (0.17 + boost * 0.17));
                boost *= 0.9;

                while (drawn + 0.012 <= progress) {
                    const from = pointOnTrail(drawn);
                    const to = pointOnTrail(drawn + 0.007);
                    trail.lineStyle(11, 0x3b2410, 0.8).lineBetween(from.x, from.y, to.x, to.y);
                    trail.lineStyle(6, 0xf2c46d, 1).lineBetween(from.x, from.y, to.x, to.y);
                    drawn += 0.012;
                }

                const tip = pointOnTrail(progress);
                camera.centerOn(tip.x, tip.y);
                if (progress >= 1) done();
            };
            scene.events.on("update", follow);
            return () => {
                director.onMove = null;
                scene.events.off("update", follow);
            };
        });

        if (!director.skipped) {
            trail.lineStyle(16, 0x8f1d1d, 1)
                .lineBetween(end.x - 26, end.y - 26, end.x + 26, end.y + 26)
                .lineBetween(end.x - 26, end.y + 26, end.x + 26, end.y - 26);
            guide?.destroy();
            director.publish({ caption: "Time to find a ship.", inWorld: true });
            worldCaption(scene, director, "Time to find a ship.", {
                at: () => ({ x: end.x - 40, y: end.y - 90 })
            });
            await director.wait(1700);
        }
    } finally {
        director.finish({ keepFrame: true });
    }

    return !director.aborted;
}
