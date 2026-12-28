// Footprints measured from the sprite art.
// Each box: [cx, cy, w, h] - cx/cy are screen px from the image bottom-centre
// (at the reference display width), w/h are in tiles.
export const FOOTPRINTS = {
  barrel:[[0,-13,.4,.4]], barrels:[[0,-18,.5,.5]], basket:[[0,-14,.4,.4]],
  box:[[0,-18,.48,.48]], bundle:[[3,-15,.45,.35]], crate:[[-1,-11,.33,.33]],
  crates:[[0,-24,.78,.78]], pot:[[-1,-9,.25,.25]], sack:[[0,-15,.42,.42]],
  supply:[[-1,-14,.2,.2]], weapon:[[-4,-15,.25,.25]], wood:[[-1,-15,.2,.2]],
  rock:[[0,-20,.42,.42]], fire:[[0,-20,.5,.5]], tripod:[[0,-28,.36,.36]],
  palm:[[-3,-8,.25,.25]], palm2:[[-9,-8,.27,.27]], palm3:[[-12,-7,.22,.22]],
  tent1:[[0,-60,1.15,1.7]], tent2:[[-2,-68,1.35,1.45]],
  tent3:[[-10,-55,.75,.75],[-72,-44,.12,.12],[75,-43,.12,.12]],
  tent4:[[20,-55,.7,.7],[-12,-30,.12,.12]],
  house:[[-11,-63,1.7,1.6],[32,-20,.5,.5]], hall:[[4,-61,1.35,2.35]],
  hut:[[0,-58,1.8,1.6]],
  wallX:[[-1,-45,1.36,.25]], wallY:[[-1,-45,.25,1.36]],
};

/** Display width of the first solid instance of each key = calibration scale 1. */
export function referenceWidths(objects, isSolid) {
  const ref = {};
  for (const o of objects) if (isSolid(o) && ref[o.key] === undefined) ref[o.key] = o.width;
  return ref;
}

/** Tile-space AABBs for one object. footX/footY = image anchor in tile units. */
export function footprintBoxes(key, footX, footY, scale) {
  const entry = FOOTPRINTS[key];
  if (!entry) return [];
  return entry.map(([cx, cy, w, h]) => {
    const sx = cx * scale, sy = cy * scale;
    const x = footX + sy / 64 + sx / 128, y = footY + sy / 64 - sx / 128;
    const hw = w * scale / 2, hh = h * scale / 2;
    return { x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh };
  });
}
