/**
 * A door that stays shut, as it is seen from outside: the sides of its hole as deep as the glass lies, a case, and leaves of glass in stiles and rails with a pull on each. `closedSquares` gives one to
 * every shut door of its houses. Worker-safe.
 *
 * ```js
 * import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildShutDoor } from 'roamwright/geometry/premises/shut-doors.js';
 *
 * const faces = new CityFaces();
 * faces.place(wallFrame([0, 0], [12, 0], 0).frame);
 * buildShutDoor(faces, { u0: 5, u1: 6.8, v0: 0, v1: 2.2 }, { thick: 0.35, leaves: 2, look: { frame: 0xe9e7e0 } });
 * ```
 *
 * @level part
 * @need the shut glass door of a house nobody goes into, with its frame and its leaves
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/** How such a door looks unless told; metres. */
export const SHUT_DOOR = Object.freeze({
  ...{ surface: 'paint', frame: 0x4a4642, wear: 0.25, handle: 0xa9adae },
  ...{ stile: 0.075, foot: 0.2, middle: 1, light: 2.5 },
});
const CASE = 0.055, // metres the case is broad
  GAP = 0.004, // half of the gap between two leaves, and round them
  PULL = 0.012, // half of a pull
  IN_SHADE = 0.62; // the share of the sky that the sides of its hole see

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, its frame that of the wall.
 * @param {{ u0: number, u1: number, v0: number, v1: number }} hole Metres along the wall and up.
 * @param {object} o
 * @param {number} o.thick How far behind the face of the wall its glass lies, metres. @param {number} [o.reveal=0] How far in the sides of the hole are built already.
 * @param {number} [o.leaves=1] How many leaves it has, side by side.
 * @param {{ surface?: string, frame?: number, wear?: number, handle?: number, stile?: number, foot?: number, middle?: number | null, light?: number }} [o.look] `frame`, sRGB, of case and leaves, and
 *   `handle` of its pulls; `stile`, the breadth of what runs round a leaf, `foot` of the rail at its foot; `middle`, how high a rail runs across it (null: none); `light`, the height of a door
 *   from which it has a fixed light over its leaves.
 * @param {{ across?: number, up?: number[], frame?: number }} [o.glazed] The glazed front it stands in, as a door of `readBuilding` has it: how many panes there are `across`, the leaves being those in the middle and
 *   the rest fixed, how high the leaves go (the first of `up`), and its `frame`, unless `look` has one.
 * @param {object} [o.wall] The `surface`, `colour` and `wear` of the wall, for the sides of its hole.
 */
export function buildShutDoor(faces, { u0, u1, v0, v1 }, { thick, reveal = 0, leaves = 1, look = {}, glazed = null, wall = {} }) {
  const { surface, frame, wear, handle, stile, foot, middle, light } = {
      ...SHUT_DOOR,
      ...(glazed?.frame !== undefined && { frame: glazed.frame }),
      ...look,
    },
    slab = (across, up, out) => faces.slab(across, up, [-thick - 0.02, -thick + out]);
  if (thick - reveal > 0.01) {
    faces.shade = IN_SHADE;
    faces.use(SURFACE[wall.surface ?? 'render'], C(wall.colour ?? 0xcfc8ba), wall.wear ?? 0.35);
    faces.recess([u0, u1], [v0, v1], [-thick, -reveal]);
    faces.shade = 1;
  }
  faces.use(SURFACE[surface], C(frame), wear);
  const head = glazed?.up ? Math.min(v0 + glazed.up[0], v1 - CASE) : v1 - v0 >= light ? v0 + 2.15 : v1 - CASE;
  for (const u of [u0, u1 - CASE]) slab([u, u + CASE], [v0, v1], 0.08);
  slab([u0 + CASE, u1 - CASE], [v1 - CASE, v1], 0.08);
  if (head < v1 - CASE) slab([u0 + CASE, u1 - CASE], [head, head + CASE], 0.08);
  const wide = (u1 - u0 - 2 * CASE) / Math.max(leaves, glazed?.across ?? 0),
    first = (u0 + u1 - wide * leaves) / 2,
    pulls = [];
  // the fixed panes at either hand: a post at every joint, the first of them the leaves' own case, over a sill
  for (let u = first; u > u0 + CASE + 0.01; u -= wide)
    for (const [at, end] of [
      [u, Math.max(u0 + CASE, u - wide)],
      [u0 + u1 - u, Math.min(u1 - CASE, u0 + u1 - u + wide)],
    ]) {
      const way = Math.sign(end - at);
      slab([Math.min(at, at + CASE * way), Math.max(at, at + CASE * way)], [v0, head], 0.07);
      slab([Math.min(at + CASE * way, end), Math.max(at + CASE * way, end)], [v0, v0 + CASE], 0.045);
    }
  // over the leaves the light is parted as they are
  if (glazed && head < v1 - CASE)
    for (let u = first - wide * Math.floor((first - u0) / wide); u < u1; u += wide)
      if (u > u0 + 2 * CASE && u < u1 - 2 * CASE) slab([u - CASE / 2, u + CASE / 2], [head + CASE, v1 - CASE], 0.07);
  for (let i = 0; i < leaves; i++) {
    const [left, right] = [first + wide * i + GAP, first + wide * (i + 1) - GAP],
      [low, high] = [v0 + 0.012, head - GAP],
      rails = [
        [low, low + foot],
        [high - stile, high],
      ];
    if (middle) rails.splice(1, 0, [v0 + middle - stile / 2, v0 + middle + stile / 2]);
    for (const u of [left, right - stile]) slab([u, u + stile], [low, high], 0.05);
    for (const up of rails) slab([left + stile, right - stile], up, 0.045);
    // two leaves are opened where they meet; a single one on its right
    pulls.push(leaves > 1 && i % 2 ? left + stile / 2 : right - stile / 2);
  }
  faces.use(SURFACE.steel, C(handle), 0.2);
  for (const u of pulls) faces.slab([u - PULL, u + PULL], [v0 + 0.85, v0 + 1.3], [-thick + 0.05, -thick + 0.1], SIDE.noBack);
}
