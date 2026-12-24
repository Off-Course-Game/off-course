import map from "../config/forestMap.json";

function isWalkable(x, y) {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
        return false;
    }

    const row = Math.floor(y / map.cellSize);
    const column = Math.floor(x / map.cellSize);

    return map.walkableRows[row]?.[column] === "1";
}

function buildBlockedRectangles() {
    const rectangles = [];
    let active = new Map();

    const columns = Math.ceil(map.width / map.cellSize);

    for (let row = 0; row * map.cellSize < map.height; row++) {
        const next = new Map();

        for (let column = 0; column < columns;) {
            if (map.walkableRows[row]?.[column] === "1") {
                column++;
                continue;
            }

            const start = column;

            while (
                column < columns &&
                map.walkableRows[row]?.[column] !== "1"
            ) {
                column++;
            }

            const key = `${start}:${column}`;

            const y = row * map.cellSize;
            const height = Math.min(
                map.cellSize,
                map.height - y
            );

            const existing = active.get(key);

            if (existing) {
                existing.height += height;
                next.set(key, existing);
            } else {
                const x = start * map.cellSize;

                const rectangle = {
                    x,
                    y,
                    width:
                        Math.min(column * map.cellSize, map.width) - x,
                    height
                };

                rectangles.push(rectangle);
                next.set(key, rectangle);
            }
        }

        active = next;
    }

    return rectangles;
}

export function createForestObstacles(scene) {
    const group = scene.physics.add.staticGroup();

    const footprints = [
        ...map.footprints,
        ...(map.fixtureFootprints ?? [])
    ]
        .filter(([x, y]) => isWalkable(x, y))
        .map(([x, y, rx, ry]) => ({
            x: x - rx,
            y: y - ry,
            width: rx * 2,
            height: ry * 2
        }));

    const rectangles = [
        ...buildBlockedRectangles(),
        ...footprints
    ];

    for (const { x, y, width, height } of rectangles) {
        const obstacle = scene.add.rectangle(
            x + width / 2,
            y + height / 2,
            width,
            height,
            0x000000
        );

        obstacle.setVisible(false);

        scene.physics.add.existing(obstacle, true);
        group.add(obstacle);
    }

    return group;
}