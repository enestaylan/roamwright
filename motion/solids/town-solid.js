/**
 * The houses of a town as solids for whoever flies among them, from the parts the town is drawn of from afar (a wall, a roof, a
 * dome: `createTowns`). Only the squares about the flier are made into faces, as they come near, and let go again behind them:
 * a town of thousands of houses holds next to nothing for it.
 *
 * ```js
 * const town = createTownSolid({ box: [] }, { box: geometry });
 * ```
 *
 * @level place
 * @need to fly among the houses of a town without going through them
 * @module
 */
import { TRS } from '../../geometry/builder/primitives.js';
import { bakeSolidShell, createSolidShell } from './solid-shell.js';

const SQUARE = 48, // metres of a square of houses
  REACH = 6, // metres about a flier within which houses are asked how near they are
  MOST_SQUARES = 24; // that are kept as faces; those within reach of one flier are sixteen at most

/**
 * The corners of parts, each the unit shape of its kind moved, turned and sized as the part says.
 *
 * @param {Array<[string, object]>} parts - Each a kind and its part: `x`, `y`, `z`, `sx`, `sy`, `sz` in metres, `ry`, `rx`, `rz` in radians.
 * @param {Object<string, import('three').BufferGeometry>} shapes - The unit shapes by kind.
 * @returns {Float32Array} Nine numbers a face.
 */
function cornersOf(parts, shapes) {
  let count = 0;
  for (const [kind] of parts) count += (shapes[kind].index ?? shapes[kind].attributes.position).count;
  const corners = new Float32Array(count * 3);
  let filled = 0;
  for (const [kind, part] of parts) {
    const { index, attributes } = shapes[kind],
      from = attributes.position.array,
      place = TRS(part.x, part.y, part.z, part.sx, part.sy, part.sz, part.ry, part.rx, part.rz).elements;
    for (let i = 0; i < (index ?? attributes.position).count; i++) {
      const at = 3 * (index ? index.array[i] : i),
        x = from[at],
        y = from[at + 1],
        z = from[at + 2];
      for (let axis = 0; axis < 3; axis++)
        corners[filled++] = place[axis] * x + place[4 + axis] * y + place[8 + axis] * z + place[12 + axis];
    }
  }
  return corners;
}

/**
 * A town's houses as one solid for `createKeepOut`.
 *
 * @param {Object<string, object[]>} items - The town's parts by kind (`Town.items`), read when a flier comes near: they must stay.
 * @param {Object<string, import('three').BufferGeometry>} shapes - The unit shapes by kind, about 1 m each way.
 * @returns {{ distance: (x: number, y: number, z: number) => number, shutIn: (x: number, y: number, z: number) => number,
 *   bounds: { x: number, y: number, z: number, r: number }, grain: number, exact: boolean } | null} As `createSolidShell` gives;
 *   null for a town without a part.
 */
export function createTownSolid(items, shapes) {
  const squares = new Map(), // by `nameOf` its place: { parts, top, shell, asked }
    wide = newSquare(), // parts wider than a square, asked wherever one is
    made = [], // the squares made into faces
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  let spread = 0, // metres a part reaches beyond the square its middle is in
    clock = 0; // counts the questions, to know which square was asked longest ago
  for (const kind in items)
    for (const part of items[kind]) {
      const leaning = part.rx || part.rz,
        breadth = Math.hypot(part.sx, part.sz) / 2 + (leaning ? Math.abs(part.sy) : 0),
        top = part.y + Math.abs(part.sy) + (leaning ? breadth : 0),
        name = nameOf(Math.floor(part.x / SQUARE), Math.floor(part.z / SQUARE));
      let held = wide;
      if (breadth <= SQUARE / 2) {
        held = squares.get(name);
        if (!held) squares.set(name, (held = newSquare()));
        for (const at of [part.x, part.z]) {
          const within = at - Math.floor(at / SQUARE) * SQUARE;
          spread = Math.max(spread, breadth - within, breadth - (SQUARE - within));
        }
      }
      held.parts.push([kind, part]);
      held.top = Math.max(held.top, top);
      [part.x - breadth, part.y - (leaning ? breadth : 0), part.z - breadth].forEach(
        (value, axis) => (low[axis] = Math.min(low[axis], value)),
      );
      [part.x + breadth, top, part.z + breadth].forEach((value, axis) => (high[axis] = Math.max(high[axis], value)));
    }
  if (low[0] > high[0]) return null;

  function shellOf(held) {
    held.asked = ++clock;
    if (held.shell === undefined) {
      const baked = held.parts.length > 0 && bakeSolidShell({ meshes: [{ position: cornersOf(held.parts, shapes) }] });
      held.shell = baked ? createSolidShell(baked, REACH) : null;
      if (made.length >= MOST_SQUARES) {
        let oldest = 0;
        for (let i = 1; i < made.length; i++) if (made[i].asked < made[oldest].asked) oldest = i;
        made[oldest].shell = undefined;
        made[oldest] = held;
      } else made.push(held);
    }
    return held.shell;
  }

  function distance(x, y, z) {
    const away = spread + REACH;
    let best = y - wide.top < REACH ? (shellOf(wide)?.distance(x, y, z) ?? REACH) : REACH;
    for (let kx = Math.floor((x - away) / SQUARE); kx <= Math.floor((x + away) / SQUARE); kx++)
      for (let kz = Math.floor((z - away) / SQUARE); kz <= Math.floor((z + away) / SQUARE); kz++) {
        const held = squares.get(nameOf(kx, kz));
        if (held && y - held.top < best) best = Math.min(best, shellOf(held)?.distance(x, y, z) ?? REACH);
      }
    return best;
  }

  function shutIn(x, y, z) {
    let roof = y < wide.top ? (shellOf(wide)?.shutIn(x, y, z) ?? -Infinity) : -Infinity;
    for (let kx = Math.floor((x - spread) / SQUARE); kx <= Math.floor((x + spread) / SQUARE); kx++)
      for (let kz = Math.floor((z - spread) / SQUARE); kz <= Math.floor((z + spread) / SQUARE); kz++) {
        const held = squares.get(nameOf(kx, kz));
        if (held && y < held.top) roof = Math.max(roof, shellOf(held)?.shutIn(x, y, z) ?? -Infinity);
      }
    return roof;
  }

  const bounds = {
    x: (low[0] + high[0]) / 2,
    y: (low[1] + high[1]) / 2,
    z: (low[2] + high[2]) / 2,
    r: Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / 2,
  };
  return { distance, shutIn, bounds, grain: 0.05, exact: true };
}

const newSquare = () => ({ parts: [], top: -Infinity, shell: undefined, asked: 0 });
// One number for a square's place, for lands of up to 50,000 km.
const nameOf = (kx, kz) => kx * 0x100000 + kz;
