import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const layout = JSON.parse(fs.readFileSync(path.join(dir, 'town-layout.json'), 'utf8'));
const W = 40, H = 34, TW = 128, TH = 64;
const names = ['Floor_Dry_01', 'Floor_Dry_02', 'Floor_Stones_01', 'Floor_Stones_02'];
const tilesets = names.map((name, i) => ({ firstgid: 1 + i * 18, name, image: `../../tilesets/town/${name}-128x64.png`, imagewidth: 384, imageheight: 384, tilewidth: TW, tileheight: TH, tilecount: 18, columns: 3, margin: 0, spacing: 0 }));
tilesets.push({ firstgid: 73, name: 'Extra ground', image: '../../tilesets/town/preview/extra-ground.png', imagewidth: 512, imageheight: 64, tilewidth: TW, tileheight: TH, tilecount: 4, columns: 4, margin: 0, spacing: 0 });
tilesets.push({ firstgid: 77, name: 'Town objects', tilewidth: Math.max(...layout.tiles.map(t => t.imagewidth)), tileheight: Math.max(...layout.tiles.map(t => t.imageheight)), tilecount: layout.tiles.length, columns: 0, objectalignment: 'bottom', tiles: layout.tiles });
const road = new Set();
for (const points of [layout.main, ...layout.branches]) for (let i = 1; i < points.length; i++) { const [a, b] = points[i - 1], [c, d] = points[i]; for (let x = Math.min(a, c); x <= Math.max(a, c) + 1; x++)for (let y = Math.min(b, d); y <= Math.max(b, d) + 1; y++)road.add(`${x},${y}`); }
const ground = [], water = [], docks = [];
for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) {
  const sea = x >= 36, dock = sea && ((y >= 3 && y <= 6) || (y >= 20 && y <= 22));
  const [a, b, c, d] = layout.market;
  ground.push(sea ? 0 : road.has(`${x},${y}`) ? 58 : (x >= a && x <= c && y >= b && y <= d) || x >= 33 ? 33 : layout.blocks.some(([a, b, c, d]) => x >= a - 1 && x <= c + 1 && y >= b - 1 && y <= d + 1) ? 4 : 76);
  water.push(sea ? 73 + ((x + y) % 2) : 0); docks.push(dock ? 75 : 0);
}
let layerId = 1, objectId = 1;
const tileLayer = (name, data) => ({ id: layerId++, name, type: 'tilelayer', x: 0, y: 0, width: W, height: H, opacity: 1, visible: true, data });
const objectLayer = (name, objects, visible = true) => ({ id: layerId++, name, type: 'objectgroup', draworder: 'topdown', opacity: 1, visible, objects });
const point = (name, x, y) => ({ id: objectId++, name, type: '', point: true, x: x * TH, y: y * TH, width: 0, height: 0, rotation: 0, visible: true });
const layers = [tileLayer('Ground', ground), tileLayer('Water', water), tileLayer('Docks', docks)];

// Environment object scaling
const BUILDING_SCALE = 1.2;

// Preserve depth ordering across houses and props.
layers.push(
  objectLayer(
    'Environment',
    layout.objects
      .slice()
      .sort((a, b) => a[0] + a[1] - b[0] - b[1])
      .map(([x, y, i, kind]) => {
        const tile = layout.tiles[i];

        const scale =
          kind === 'Buildings' ? BUILDING_SCALE : 1;

        return {
          id: objectId++,
          name: kind,
          type: '',
          gid: 77 + i,
          x: x * TH,
          y: y * TH,
          width: Math.round(tile.imagewidth * scale),
          height: Math.round(tile.imageheight * scale),
          rotation: 0,
          visible: true
        };
      })
  )
);

layers.push(
  objectLayer(
    'SpawnPoints',
    [
      point('Player', ...layout.start),
      point('Pirate', 3.5, 27.5)
    ],
    false
  )
);

const escapeRoute = layout.escapeRoute;

if (
  !Array.isArray(escapeRoute) ||
  escapeRoute.length === 0
) {
  throw new Error(
    "Town escape route is missing"
  );
}

layers.push(
  objectLayer(
    'EscapeRoute',
    escapeRoute.map(([x, y], index) =>
      point(`Waypoint ${index + 1}`, x, y)
    ),
    false
  )
);
layers.push(objectLayer('Collectibles', layout.stones.map(([x, y], i) => point(`Stone ${i + 1}`, x + .5, y + .5)), false));
layers.push(objectLayer('Goal', [point('Goal', ...layout.goal)], false));

// Initial collision footprint ratios.
// All dimensions are measured in world pixels.
const COLLISION_PROFILES = {
  building: {
    width: 0.65,
    height: 0.25
  },
  largeProp: {
    width: 0.55,
    height: 0.25
  },
  smallProp: {
    width: 0.50,
    height: 0.25
  },
  tree: {
    width: 0.18,
    height: 0.08
  }
};

function getCollisionProfile(tile) {
  const filename = path.basename(tile.image);

  if (filename.startsWith('house-')) {
    return COLLISION_PROFILES.building;
  }

  if (filename.startsWith('tree-')) {
    return COLLISION_PROFILES.tree;
  }

  if (filename.startsWith('prop-')) {
    return tile.imagewidth >= 150
      ? COLLISION_PROFILES.largeProp
      : COLLISION_PROFILES.smallProp;
  }

  throw new Error(
    `Unknown collision profile: ${filename}`
  );
}

const environmentLayer = layers.find(
  layer => layer.name === 'Environment'
);

const collisionObjects = environmentLayer.objects.map(
  object => {
    const tile = layout.tiles.find(
      tile => tile.id === object.gid - 77
    );

    const profile = getCollisionProfile(tile);

    const bodyWidth = Math.round(
      object.width * profile.width
    );

    const bodyHeight = Math.round(
      object.height * profile.height
    );

    return {
      id: objectId++,
      name: `Collision-${object.id}`,
      type: '',
      point: true,
      x: object.x,
      y: object.y,
      width: 0,
      height: 0,
      rotation: 0,
      visible: true,
      properties: [
        {
          name: 'bodyWidth',
          type: 'float',
          value: bodyWidth
        },
        {
          name: 'bodyHeight',
          type: 'float',
          value: bodyHeight
        },
        {
          name: 'environmentId',
          type: 'int',
          value: object.id
        }
      ]
    };
  }
);

layers.push(
  objectLayer(
    'Collisions',
    collisionObjects,
    false
  )
);
for (const t of tilesets) for (const image of t.image ? [t.image] : t.tiles.map(t => t.image)) if (!fs.existsSync(path.resolve(dir, image))) throw Error(`Missing asset: ${image}`);
const map = { type: 'map', version: '1.10', orientation: 'isometric', renderorder: 'right-down', infinite: false, width: W, height: H, tilewidth: TW, tileheight: TH, nextlayerid: layerId, nextobjectid: objectId, layers, tilesets };
fs.writeFileSync(path.join(dir, 'town.json'), JSON.stringify(map, null, 2) + '\n');
console.log(`Town generated: ${W}x${H}, ${layout.objects.length} environment objects`);
