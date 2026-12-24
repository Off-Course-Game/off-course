
const DIRECTIONS = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0]
];

export function createTownNavigation({
    map,
    tileToWorld,
    worldToTile,
    isWalkablePosition,
    clearanceX = 14,
    clearanceY = 8
}) {
    const blocked = new Set();

    const key = (x, y) => `${x},${y}`;

    const collisionLayer = map.layers.find(
        layer => layer.name === "Collisions"
    );

    if (!collisionLayer) {
        throw new Error("Town collision layer is missing");
    }

    const obstacles = collisionLayer.objects.map(object => {
        const properties = Object.fromEntries(
            (object.properties ?? []).map(property => [
                property.name,
                property.value
            ])
        );

        const position = tileToWorld(
            object.x / map.tileheight,
            object.y / map.tileheight
        );

        return {
            left: position.x - properties.bodyWidth / 2,
            right: position.x + properties.bodyWidth / 2,
            top: position.y - properties.bodyHeight,
            bottom: position.y
        };
    });

    function isSafePosition(x, y) {
        const corners = [
            [x - clearanceX, y - clearanceY],
            [x + clearanceX, y - clearanceY],
            [x - clearanceX, y + clearanceY],
            [x + clearanceX, y + clearanceY]
        ];

        if (!corners.every(([px, py]) =>
            isWalkablePosition(px, py)
        )) {
            return false;
        }

        return !obstacles.some(obstacle =>
            x + clearanceX >= obstacle.left &&
            x - clearanceX <= obstacle.right &&
            y + clearanceY >= obstacle.top &&
            y - clearanceY <= obstacle.bottom
        );
    }

    function getWorldPoint(x, y) {
        return tileToWorld(x + 0.5, y + 0.5);
    }

    for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
            const point = getWorldPoint(x, y);

            if (!isSafePosition(point.x, point.y)) {
                blocked.add(key(x, y));
            }
        }
    }

    function isWalkable(x, y) {
        return (
            x >= 0 &&
            x < map.width &&
            y >= 0 &&
            y < map.height &&
            !blocked.has(key(x, y))
        );
    }

    function isSegmentWalkable(from, to) {
        const distance = Math.hypot(
            to.x - from.x,
            to.y - from.y
        );

        const steps = Math.max(1, Math.ceil(distance / 4));

        for (let i = 0; i <= steps; i++) {
            const ratio = i / steps;

            const x = from.x + (to.x - from.x) * ratio;
            const y = from.y + (to.y - from.y) * ratio;

            if (!isSafePosition(x, y)) {
                return false;
            }
        }

        return true;
    }


    function nearestWalkableTile(
        worldX,
        worldY,
        requireConnection = false
    ) {
        const tile = worldToTile(worldX, worldY);

        const originX = Math.floor(tile.x);
        const originY = Math.floor(tile.y);

        let best = null;
        let bestDistance = Infinity;

        for (let y = originY - 3; y <= originY + 3; y++) {
            for (let x = originX - 3; x <= originX + 3; x++) {
                if (!isWalkable(x, y)) continue;

                const point = getWorldPoint(x, y);

                if (
                    requireConnection &&
                    !isSegmentWalkable(
                        { x: worldX, y: worldY },
                        point
                    )
                ) {
                    continue;
                }

                const distance = Math.hypot(
                    point.x - worldX,
                    point.y - worldY
                );

                if (distance < bestDistance) {
                    bestDistance = distance;
                    best = { x, y };
                }
            }
        }

        return best;
    }


    function heuristic(a, b) {
        return Math.abs(a.x - b.x) +
            Math.abs(a.y - b.y);
    }

    function findPath(startWorld, targetWorld) {
        const start = nearestWalkableTile(
            startWorld.x,
            startWorld.y,
            true
        );

        const goal = nearestWalkableTile(
            targetWorld.x,
            targetWorld.y
        );

        if (!start || !goal) return [];

        const startKey = key(start.x, start.y);
        const goalKey = key(goal.x, goal.y);

        const open = [{
            ...start,
            g: 0,
            f: heuristic(start, goal)
        }];

        const cameFrom = new Map();
        const costs = new Map([[startKey, 0]]);
        const closed = new Set();

        while (open.length > 0) {
            open.sort((a, b) => a.f - b.f);

            const current = open.shift();
            const currentKey = key(current.x, current.y);

            if (closed.has(currentKey)) continue;

            if (currentKey === goalKey) {
                const path = [];
                let node = current;

                while (node) {
                    path.push(getWorldPoint(node.x, node.y));
                    node = cameFrom.get(key(node.x, node.y));
                }

                return path.reverse();
            }

            closed.add(currentKey);

            for (const [dx, dy] of DIRECTIONS) {
                const x = current.x + dx;
                const y = current.y + dy;

                if (!isWalkable(x, y)) continue;

                if (!isSegmentWalkable(
                    getWorldPoint(current.x, current.y),
                    getWorldPoint(x, y)
                )) {
                    continue;
                }

                const nextKey = key(x, y);

                if (closed.has(nextKey)) continue;

                const cost = current.g + 1;

                if (cost >= (costs.get(nextKey) ?? Infinity)) {
                    continue;
                }

                costs.set(nextKey, cost);
                cameFrom.set(nextKey, current);

                open.push({
                    x,
                    y,
                    g: cost,
                    f: cost + heuristic({ x, y }, goal)
                });
            }
        }

        return [];
    }

    return {
        findPath,
        isWalkable,
        isSafePosition,
        isSegmentWalkable,
        getWorldPoint
    };
}
