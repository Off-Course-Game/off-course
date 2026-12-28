// Depth sorting by tile-space footprints (a single y value is not enough for long/large sprites).
const E = 0.001;
const sep = (a, b) => a.x1 <= b.x0 + E || a.y1 <= b.y0 + E;
export function isBehind(a, b) {
  const ab = sep(a, b), ba = sep(b, a);
  if (ab !== ba) return ab;
  return a.x0 + a.x1 + a.y0 + a.y1 < b.x0 + b.x1 + b.y0 + b.y1;
}
const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/** items: {box, rect}. Topological order, computed once. Sets item.depth. */
export function sortStatic(items) {
  const seen = new Set();
  let next = 0;
  const visit = item => {
    if (seen.has(item)) return;
    seen.add(item);
    for (const other of items)
      if (other !== item && overlaps(item.rect, other.rect) && isBehind(other.box, item.box)) visit(other);
    item.depth = (next += 10);
  };
  [...items].sort((a, b) => (a.box.x0 + a.box.y0) - (b.box.x0 + b.box.y0)).forEach(visit);
}

/** Depth for a moving actor among the sorted static items. */
export function actorDepth(items, box, rect) {
  let lo = -Infinity, hi = Infinity, ground = 0;
  for (const item of items) {
    const front = item.box.x0 + item.box.y0 <= box.x0 + box.y0;
    if (front) ground = Math.max(ground, item.depth);
    if (!overlaps(rect, item.rect)) continue;
    if (isBehind(item.box, box)) lo = Math.max(lo, item.depth);
    else hi = Math.min(hi, item.depth);
  }
  if (lo === -Infinity) return hi === Infinity ? ground + 5 : hi - 5;
  return Math.min(lo + 5, hi - 5);
}
