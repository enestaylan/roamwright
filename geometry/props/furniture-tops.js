/**
 * Where a place's furniture has its tops: the boards of its tables, benches, counters and beds and the bars of its rails, each
 * noted by whatever builds it, so that people keep their bodies out of it and lay their arms on it (figure-at-furniture.js).
 * Every length is metres in the world, `turn` radians about the vertical.
 *
 * ```js
 * const tops = [furnitureTop({ x: 2, z: 0, hx: 0.8, hz: 0.5, top: 0.76, under: 0.7 })], // a table 1.6 m by 1 m
 *   beside = [];
 * if (topsWithin(tops, { x: 1, z: 0, reach: 0.4, low: 0.5, high: 1.1 }, beside)) console.log(beside[0].top);
 * ```
 *
 * @level part
 * @need hands and people that find the table beside them, and keep out of it
 * @module
 */

/**
 * @typedef {object} FurnitureTop
 * @property {number} x Its middle; `z` likewise.
 * @property {number} z
 * @property {number} hx Half its size along its own x; `hz` along its own z.
 * @property {number} hz
 * @property {number} c The cosine of its turn; `s` the sine.
 * @property {number} s
 * @property {number} top The height of its upper face.
 * @property {number} under The height down to which it is solid: the foot of a table's apron, the floor under a chest.
 * @property {boolean} thin Whether it is a panel on its edge, a chair's back or a screen: arms keep out of it, and nobody lies or leans on it.
 * @property {?{visible: boolean}} host What it stands and goes with, when it is not always there.
 * @property {boolean} [roams] Whether it is carried about, a boat's thwart or a cart's side, and its place set anew from frame to frame.
 */

/**
 * A top, as people are told of it.
 * @param {object} it
 * @param {number} it.x Its middle; `z` likewise.
 * @param {number} it.z
 * @param {number} it.hx Half its size along its own x; `hz` along its own z.
 * @param {number} it.hz
 * @param {number} it.top The height of its upper face.
 * @param {number} [it.under=0] The height down to which it is solid.
 * @param {number} [it.turn=0] Its turn.
 * @param {boolean} [it.thin=false] Whether it is a panel on its edge.
 * @param {?{visible: boolean}} [it.host=null] What it is shown with.
 * @returns {FurnitureTop}
 */
export const furnitureTop = ({ x, z, hx, hz, top, under = 0, turn = 0, thin = false, host = null }) => ({
  x,
  z,
  hx,
  hz,
  c: Math.cos(turn),
  s: Math.sin(turn),
  top,
  under,
  thin,
  host,
});

/**
 * Where a point is from the nearest edge of a top, seen from above.
 * @param {FurnitureTop} it
 * @param {number} x
 * @param {number} z
 * @param {{x: number, z: number, far: number}} out `far`: how far off the edge it is, less than 0 inside it; (x, z): the way out, a unit.
 * @returns {object} `out`.
 */
export function offTop(it, x, z, out) {
  const dx = x - it.x,
    dz = z - it.z,
    lx = dx * it.c - dz * it.s,
    lz = dx * it.s + dz * it.c,
    ox = Math.abs(lx) - it.hx,
    oz = Math.abs(lz) - it.hz;
  let nx = 0,
    nz = 0;
  if (ox > 0 && oz > 0) {
    out.far = Math.hypot(ox, oz);
    nx = (Math.sign(lx) * ox) / out.far;
    nz = (Math.sign(lz) * oz) / out.far;
  } else if (ox > oz) {
    out.far = ox;
    nx = lx < 0 ? -1 : 1;
  } else {
    out.far = oz;
    nz = lz < 0 ? -1 : 1;
  }
  out.x = nx * it.c + nz * it.s;
  out.z = nz * it.c - nx * it.s;
  return out;
}

/**
 * Sets tops laid out in a frame of their own (a set's, a tent's) into a place's list.
 * @param {FurnitureTop[] | undefined} into The place's; nothing is set into a place that keeps none.
 * @param {FurnitureTop[]} tops Those of the frame, its floor at 0.
 * @param {object} at Where the frame stands.
 * @param {number} at.x
 * @param {number} at.y Its floor's height.
 * @param {number} at.z
 * @param {number} [at.turn=0] Its turn.
 * @param {?{visible: boolean}} [at.host=null] What they are shown with.
 */
export function setTops(into, tops, { x, y, z, turn = 0, host = null }) {
  if (!into) return;
  const c = Math.cos(turn),
    s = Math.sin(turn);
  for (const it of tops)
    into.push({
      ...it,
      x: x + it.x * c + it.z * s,
      z: z - it.x * s + it.z * c,
      c: it.c * c - it.s * s,
      s: it.s * c + it.c * s,
      top: it.top + y,
      under: it.under + y,
      host: host ?? it.host,
    });
}

/**
 * Takes what goes with something out of a place's list again: a table a scene has put away or set elsewhere.
 * @param {FurnitureTop[] | undefined} from The place's.
 * @param {{visible: boolean}} host What they were shown with.
 */
export function takeTops(from, host) {
  if (!from) return;
  let kept = 0;
  for (const it of from) if (it.host !== host) from[kept++] = it;
  from.length = kept;
}

const CELL = 4, // metres
  FARTHEST = 2, // metres of reach a cell answers for: what is within it of any spot of the cell is filed there
  ROAMING = 'roaming', // the key of those that are carried about: they are looked at wherever somebody is
  filed = new WeakMap(), // the lists filed by cell, and how long each was
  cellKey = (ix, iz) => ix * 73856093 + iz;
// A place may tell of thousands: they are filed by where they stand, anew when the list has grown or shrunk.
function cellsOf(tops) {
  const kept = filed.get(tops);
  if (kept?.count === tops.length && kept.last === tops.at(-1)) return kept.cells;
  const cells = new Map();
  cells.set(ROAMING, []);
  for (const it of tops) {
    if (it.roams) {
      cells.get(ROAMING).push(it);
      continue;
    }
    const wideX = Math.abs(it.c) * it.hx + Math.abs(it.s) * it.hz + FARTHEST,
      wideZ = Math.abs(it.s) * it.hx + Math.abs(it.c) * it.hz + FARTHEST;
    for (let ix = Math.floor((it.x - wideX) / CELL); ix <= Math.floor((it.x + wideX) / CELL); ix++)
      for (let iz = Math.floor((it.z - wideZ) / CELL); iz <= Math.floor((it.z + wideZ) / CELL); iz++) {
        const key = cellKey(ix, iz);
        if (cells.has(key)) cells.get(key).push(it);
        else cells.set(key, [it]);
      }
  }
  filed.set(tops, { count: tops.length, last: tops.at(-1), cells });
  return cells;
}

const _off = { x: 0, z: 0, far: 0 };
/**
 * The tops within reach of somebody.
 * @param {FurnitureTop[]} tops The place's.
 * @param {object} about
 * @param {number} about.x Where they are; `z` likewise.
 * @param {number} about.z
 * @param {number} about.reach Metres, 2 at the most.
 * @param {number} about.low The least height of a top that counts, and `high` the greatest.
 * @param {number} about.high
 * @param {FurnitureTop[]} out Filled with them.
 * @returns {number} How many there are.
 */
export function topsWithin(tops, about, out) {
  const cells = cellsOf(tops),
    here = cells.get(cellKey(Math.floor(about.x / CELL), Math.floor(about.z / CELL)));
  out.length = takeWithin(cells.get(ROAMING), about, out, here ? takeWithin(here, about, out, 0) : 0);
  return out.length;
}

function takeWithin(some, { x, z, reach, low, high }, out, n) {
  for (let i = 0; i < some.length; i++) {
    const it = some[i];
    if (it.top < low || it.under > high) continue;
    if (it.host && !it.host.visible) continue;
    if (offTop(it, x, z, _off).far < reach) out[n++] = it;
  }
  return n;
}
