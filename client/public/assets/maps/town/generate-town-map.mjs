import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const layout = JSON.parse(fs.readFileSync(path.join(dir, 'town-layout.json'), 'utf8'));
const W = 40, H = 34, TW = 128, TH = 64;
const names = ['Floor_Dry_01', 'Floor_Dry_02', 'Floor_Stones_01', 'Floor_Stones_02'];
const tilesets = names.map((name, i) => ({ firstgid: 1 + i * 18, name, image: `../../tilesets/town/${name}-128x64.png`, imagewidth: 384, imageheight: 384, tilewidth: TW, tileheight: TH, tilecount: 18, columns: 3, margin: 0, spacing: 0 }));
tilesets.push({ firstgid: 73, name: 'Extra ground', image: '../../tilesets/town/v9/extra-ground.png', imagewidth: 512, imageheight: 64, tilewidth: TW, tileheight: TH, tilecount: 4, columns: 4, margin: 0, spacing: 0 });
tilesets.push({ firstgid: 77, name: 'Town objects', tilewidth: Math.max(...layout.tiles.map(t => t.imagewidth)), tileheight: Math.max(...layout.tiles.map(t => t.imageheight)), tilecount: layout.tiles.length, columns: 0, objectalignment: 'bottom', tiles: layout.tiles });
// Continuous visual surface. Tile index is stable and independent of collision geometry.
const TERRAIN_GID = 77 + Math.max(...layout.tiles.map(tile => tile.id)) + 1;
for (let batch = 0; batch < Math.ceil(W * H / 256); batch++) {
  tilesets.push({ firstgid: TERRAIN_GID + batch * 256, name: `Town surface ${batch}`, image: `../../tilesets/town/v8/town-surface-${batch}.png`, imagewidth: 2048, imageheight: 1024, tilewidth: TW, tileheight: TH, tilecount: 256, columns: 16, margin: 0, spacing: 0 });
}
// Twelve visually continuous deck tiles, preserving the original walkable footprint.
const DOCK_GID = TERRAIN_GID + Math.ceil(W * H / 256) * 256;
tilesets.push({ firstgid: DOCK_GID, name: 'Town aligned dock', image: '../../tilesets/town/v9/dock-deck.png', imagewidth: 512, imageheight: 192, tilewidth: TW, tileheight: TH, tilecount: 12, columns: 4, margin: 0, spacing: 0 });
const ground = [], water = [], docks = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const sea = x >= 36;
  const dock = sea && ((y >= 3 && y <= 5) || (y >= 20 && y <= 22));
  const gid = TERRAIN_GID + y * W + x;
  ground.push(sea ? 0 : gid);
  water.push(sea ? gid : 0);
  docks.push(dock ? DOCK_GID + (y - (y <= 5 ? 3 : 20)) * 4 + (x - 36) : 0);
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
      .map(([x, y, i, kind, visualScale, solid]) => {
        const tile = layout.tiles[i];

        const scale = Number.isFinite(visualScale)
          ? visualScale
          : kind === 'Buildings' ? BUILDING_SCALE : 1;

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
          visible: true,
          properties: [{ name: 'solid', type: 'bool', value: solid ?? (kind === 'Buildings') }]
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

  if (filename.startsWith('harbor-mooring-post')) {
    return { width: 0.54, height: 0.20 };
  }

  if (filename.startsWith('prop-stall-')) {
    return { width: 0.62, height: 0.22 };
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

const collisionObjects = environmentLayer.objects
  .filter(object => object.properties?.some(p => p.name === 'solid' && p.value === true))
  .map(object => {
    const tile = layout.tiles.find(
      tile => tile.id === object.gid - 77
    );

    const profile = getCollisionProfile(tile);

    const bodyWidth = Math.round(
      object.width * profile.width
    );

    const bodyHeight = tile.collisionBodyHeight ?? Math.round(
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
