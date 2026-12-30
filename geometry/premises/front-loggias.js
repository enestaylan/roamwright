/**
 * The loggias of a building told by its plan: rooms without a front wall, cut into the house, each with a parapet at its edge, a door and a window in the wall behind it, a post where it is broad and
 * what those who live there keep on it. An open stair of a house of flats is one too, over another on every storey. A front has them as `loggias` (`planFront`, `buildFront`). Worker-safe.
 *
 * ```js
 * import { loggiaHoles } from 'roamwright/geometry/premises/front-loggias.js';
 *
 * // two side by side on each of three floors; the stair in the middle has a post and no window
 * const loggias = { at: [3, 9], wide: 4, deep: 1.6, from: 0, window: { wide: 1.2, sill: 0.9, head: 2.2, off: 1.1 } };
 * loggiaHoles(loggias, { length: 12, levels: [0, 3, 6, 9] }).length; // 6
 * ```
 *
 * @level part
 * @need loggias cut into the wall of a house of flats, or its open staircase, one over another
 * @module
 */
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { buildAirUnit, buildPots, buildWashing } from '../towns/city-balconies.js';
import { LEVEL } from '../towns/city-window.js';
import { createHash } from '../../math/numbers/random.js';
import { balconyPlaces } from './front-balconies.js';
import { wallRound } from './wall-round.js';

/**
 * @typedef {object} FrontLoggias
 * @property {number} [every=7] @property {(number | { at: number, wide: number })[]} [at] @property {number} [wide=4] @property {number} [from=1] @property {number} [to] @property {number} [least=0]
 *   Where they are, as `FrontBalconies` has it.
 * @property {number} [deep=1.5] How far they go into the house, metres. @property {number} [head=2.5] How high they are.
 * @property {number} [parapet=1] How high the wall at their edge is, metres; 0 for none. @property {number} [thick=0.12] And how thick.
 * @property {number} [coping] The colour of a slab along its top; none unless told. @property {number} [rail] The colour of a thin rail over it; none unless told.
 * @property {number} [post=0] The breadth of a post in the middle of its edge, metres.
 * @property {{ wide?: number, high?: number, panes?: number[], frame?: number, off?: number, room?: string } | null} [door] The glass door in the wall behind; `off`, metres from its middle. Null for none.
 * @property {{ wide: number, sill: number, head: number, off: number } | null} [window] A window beside it.
 * @property {import('../towns/city-balconies.js').BalconyThings} [things] What is kept there, each how likely, 0 to 1.
 * @property {number} [shade=0.62] The share of its sky that is left to it, 0 to 1.
 */

const USUAL = Object.freeze({ from: 1, wide: 4, deep: 1.5, head: 2.5, parapet: 1, thick: 0.12, post: 0, window: null, shade: 0.62 }),
  DOOR = Object.freeze({ wide: 1, high: 2.15, panes: [1, 1], bar: 0.07, off: 0, sunk: 0.1 }),
  EDGE = 0.12; // metres of wall between a window in the back and the corner

/**
 * The openings of a front's loggias, as holes of it.
 *
 * @param {FrontLoggias | null | undefined} told
 * @param {{ length: number, levels: number[], lowest?: number }} wall As `planFront` takes it.
 * @param {object} [windows] What the windows of that wall are, for what a door does not say.
 * @returns {object[]} Each `{ kind: 'loggia', u0, u1, v0, v1, storey, deep, told, inner }`; `inner`, the holes in the wall behind it, as windows.
 */
export function loggiaHoles(told, wall, windows) {
  if (!told) return [];
  const words = { ...USUAL, ...told },
    { deep, head, door, window } = words;
  return balconyPlaces({ ...words }, wall).map(({ u0, u1, storey }) => {
    const floor = wall.levels[storey],
      middle = (u0 + u1) / 2,
      like = { kind: 'window', storey, sunk: 0.1, frame: windows?.frame, room: windows?.room, bar: windows?.bar ?? 0.06 },
      hole = ({ wide, off = 0, low, high, ...more }) => {
        const half = Math.min(wide, u1 - u0 - EDGE * 2) / 2,
          at = Math.max(u0 + EDGE + half, Math.min(u1 - EDGE - half, middle + off));
        return { ...like, ...more, u0: at - half, u1: at + half, v0: floor + low, v1: floor + high };
      };
    return {
      ...{ kind: 'loggia', u0, u1, v0: floor, v1: floor + head, storey, deep, told: words },
      inner: [
        ...(door === null ? [] : [hole({ ...DOOR, ...door, low: 0.04, high: door?.high ?? DOOR.high })]),
        ...(window ? [hole({ panes: [2, 1], ...window, low: window.sill, high: window.head })] : []),
      ],
    };
  });
}

/**
 * Builds one, the front's frame set on `faces`.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is built into, by its `frame` and `view`.
 * @param {ReturnType<typeof loggiaHoles>[number]} hole
 * @param {{ surface?: string, colour?: number, wear?: number }} wall The wall's stuff.
 * @param {number} seed The same draws the same things on it.
 * @param {(inner: object) => void} window Builds a window in the wall behind, the frame set to it (`buildFront` has it).
 */
export function buildLoggia(faces, hole, wall, seed, window) {
  const { u0, u1, v0, v1, deep, inner, told } = hole,
    { parapet, thick, coping, rail, post, things = {}, shade } = told,
    { frame, view } = faces,
    { surface = 'render', colour = 0xcfc8ba, wear = 0.35 } = wall,
    plaster = () => faces.use(SURFACE[surface], C(colour), wear, seed);
  plaster();
  faces.shade = shade;
  faces.recess([u0, u1], [v0, v1], [-deep, 0]);
  faces.place({ ...frame, x: frame.x - frame.nx * deep, z: frame.z - frame.nz * deep }, view);
  wallRound(faces, { across: [u0, u1], up: [v0, v1], holes: inner, drip: inner.some(h => h.stain) ? 0.1 : 0 });
  for (const each of inner) window(each);
  faces.place(frame, view);
  faces.shade = 1;
  plaster();
  if (post) faces.slab([(u0 + u1 - post) / 2, (u0 + u1 + post) / 2], [v0, v1], [-post, -0.01], SIDE.all - SIDE.top - SIDE.bottom);
  if (!parapet) return;
  faces.slab([u0, u1], [v0, v0 + parapet], [-thick, 0], SIDE.front + SIDE.back + SIDE.top);
  if (coping !== undefined) {
    faces.use(SURFACE.concrete, C(coping), 0.5, seed);
    faces.slab([u0 + 0.004, u1 - 0.004], [v0 + parapet, v0 + parapet + 0.04], [-thick - 0.03, 0.03], SIDE.all);
  }
  const top = v0 + parapet + (coping === undefined ? 0 : 0.04);
  if (rail !== undefined) {
    faces.use(SURFACE.metal, C(rail), 0.4, seed);
    const count = Math.max(1, Math.round((u1 - u0) / 1.3));
    faces.bar([u0, top + 0.14, -thick / 2], [u1, top + 0.14, -thick / 2], 0.018);
    for (let i = 0; i < count; i++) {
      const u = u0 + ((u1 - u0) * (i + 0.5)) / count;
      faces.bar([u, top - 0.01, -thick / 2], [u, top + 0.13, -thick / 2], 0.012);
    }
  }
  const chance = createHash(seed * 131 + Math.round(v0 * 10) + Math.round(u0 * 7)),
    own = n => chance(n, 3, 17),
    work = { walls: faces, level: LEVEL.near, chance, dress: { wear, seed } },
    { plants = 0, washing = 0, cooler = 0 } = things,
    hung = own(1) < washing;
  if (hung) buildWashing(work, [u0 + 0.1, Math.min(u1, u0 + 2.6)], v0, 0.02, n => own(100 + n));
  if (own(2) < cooler) buildAirUnit(work, [u0 + 0.6, v0 + 0.04], -deep);
  if (own(3) < plants + 0.25) buildPots(work, [u0, u1], [top, -thick / 2], { plants, own, least: hung ? 2.3 : 0, broad: [0.2, 0.3] });
}
