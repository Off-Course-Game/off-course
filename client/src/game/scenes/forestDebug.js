export function createForestDebug(scene, map, player, obstacles) {
    const camera = scene.cameras.main;
    const originalZoom = camera.zoom;

    let overview = false;
    let showCollisions = false;
    let showAnchors = false;

    const collisionGraphics = scene.add.graphics()
        .setDepth(100000)
        .setVisible(false);

    const markers = Object.entries(map.anchors).map(([name, anchor]) => {
        const dot = scene.add.circle(0, 0, 5, 0xffd166)
            .setStrokeStyle(1, 0xffffff);

        const label = scene.add.text(10, 0, name, {
            fontSize: "13px",
            color: "#ffffff",
            backgroundColor: "#14251d",
            padding: { x: 4, y: 3 }
        }).setOrigin(0, 0.5);

        const container = scene.add.container(
            anchor.x,
            anchor.y,
            [dot, label]
        ).setDepth(100001).setVisible(false);

        return { name, container, label };
    });

    function updateMarkers() {
        for (const marker of markers) {
            marker.container.setScale(1 / camera.zoom);
            marker.container.setVisible(showAnchors);

            marker.label.setVisible(
                !overview || !marker.name.startsWith("pillar-")
            );
        }
    }
    function toggleOverview() {
        overview = !overview;

        if (overview) {
            camera.stopFollow();
            camera.removeBounds();

            const zoom = Math.min(
                camera.width / map.width,
                camera.height / map.height
            ) * 0.98;

            camera.setZoom(zoom);
            camera.centerOn(map.width / 2, map.height / 2);
        } else {
            camera.setZoom(originalZoom);
            camera.setBounds(0, 0, map.width, map.height);

            camera.centerOn(player.x, player.y);
            camera.startFollow(player, true, 0.15, 0.15);
        }

        updateMarkers();
    }

    function toggleCollisions() {
        showCollisions = !showCollisions;
        collisionGraphics.clear();

        if (showCollisions) {
            collisionGraphics.fillStyle(0xff3030, 0.45);

            for (const obstacle of obstacles.getChildren()) {
                const body = obstacle.body;

                if (!body || !body.enable) continue;

                collisionGraphics.fillRect(
                    body.left,
                    body.top,
                    body.width,
                    body.height
                );
            }
        }

        collisionGraphics.setVisible(showCollisions);
    }

    function toggleAnchors() {
        showAnchors = !showAnchors;
        updateMarkers();
    }

    const keyboard = scene.input.keyboard;

    function handleKeyDown(event) {
        if (event.repeat) return;

        switch (event.code) {
            case "KeyM":
                toggleOverview();
                break;

            case "KeyB":
                toggleCollisions();
                break;

            case "KeyN":
                toggleAnchors();
                break;
        }
    }

    keyboard.on("keydown", handleKeyDown);

    scene.registerCleanup(() => {
        keyboard.off("keydown", handleKeyDown);

        if (collisionGraphics.scene) {
            collisionGraphics.destroy();
        }

        for (const marker of markers) {
            if (marker.container.scene) {
                marker.container.destroy();
            }
        }
    });
}