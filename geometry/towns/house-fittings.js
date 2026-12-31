/**
 * What hangs on the walls of a house of flats and stands at its door, once the house itself is built: its number, steps with a railing up to a raised door, a tiled porch on columns, struts under a broad eave, rain pipes with a bend
 * at the gutter, cables gone slack, an aerial or a dish on the roof, rows of
 * solar panels on its slope. `buildFitting` (street-fittings.js) makes each by its name, in the frame of its wall. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { stepFloors } from 'roamwright/geometry/towns/house-fittings.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 *
 * const faces = new CityFaces(),
 *   wall = { x: 0, z: 0, ax: 1, az: 0, pick: 0.4 }; // its left end, and the way along it: it looks to +z
 * buildFitting(faces, { ...wall, kind: 'houseNumber', y: 5, text: '22' });
 * const steps = { ...wall, kind: 'doorSteps', y: 1.2, x: 4, drop: 1.2 };
 * buildFitting(faces, steps);
 * stepFloors(steps); // the prisms one stands on, for `heightOnFloors`
 * buildFitting(faces, { ...wall, kind: 'rainPipe', y: 0.2, x: 6, high: 8, reach: 0.7 });
 * buildFitting(faces, { ...wall, kind: 'slopePanels', y: 9, slope: 0.4, rows: [{ along: 1, up: 0.3, count: 9 }, { along: 2, up: 2, count: 7 }] });
 * ```
 *
 * @level part
 * @need a house number, steps to a raised door, struts under an eave, a rain pipe, loose cables, an aerial or solar panels on a house of flats
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { layRound } from '../builder/city-round.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { hangDish } from './city-wall-things.js';
import { layWriting, textWidth } from './sign-letters.js';

const RISER = 0.165, // metres, the highest
  TREAD = 0.3,
  SUNK = 1.2, // metres a flight goes down into the ground
  RAIL_HIGH = 0.95,
  FRAME = 0.05, // metres that of a panel to the sun is broad
  ON_TILES = 0.1;

const pipe = (faces, from, to, thick, sides = 7) => {
  const way = to.map((n, k) => n - from[k]),
    long = Math.hypot(...way);
  layRound(faces, from, way, [[thick, 0], [thick, long]], sides); // prettier-ignore
};

// Upright bars between two rails, from one point of the frame to another, the rail as steep as the way between them.
function railing(faces, from, to, { apart = 0.13, high = RAIL_HIGH } = {}) {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]),
    count = Math.max(1, Math.round(long / apart)),
    at = (share, up) => [0, 1, 2].map(k => from[k] + (to[k] - from[k]) * share + (k === 1 ? up : 0));
  faces.bar(at(0, high), at(1, high), 0.02);
  faces.bar(at(0, 0.12), at(1, 0.12), 0.012);
  for (let i = 0; i <= count; i++) {
    const isPost = i === 0 || i === count;
    faces.bar(at(i / count, isPost ? -0.05 : 0.12), at(i / count, high), isPost ? 0.02 : 0.008);
  }
}

/**
 * @param {number} drop Metres from a door's floor to the ground before it.
 * @returns {number} Metres that the steps of `doorSteps` go on beyond the landing.
 */
export const flightLength = drop => (Math.max(1, Math.ceil(drop / RISER)) - 1) * TREAD;

// How a flight goes: its risers, and what of it lies where, each a box over `[u0, u1]` along the wall and `[out0, out1]` before it, its top `top` over the row's height: the landing first.
function flightOf({ wide = 2.4, deep = 1.5, drop = 0.3, side = 0 }) {
  const steps = Math.max(1, Math.ceil(drop / RISER)),
    rise = drop / steps,
    half = wide / 2,
    boxes = [{ u: [-half, half], out: [-0.03, deep], top: -0.02 }];
  for (let i = 1; i < steps; i++) {
    const [near, far] = [(i - 1) * TREAD, i * TREAD],
      ends = [side * (half + near), side * (half + far)];
    boxes.push({
      ...(side ? { u: [Math.min(...ends), Math.max(...ends)], out: [-0.03, deep] } : { u: [-half, half], out: [deep + near, deep + far] }),
      top: -0.02 - i * rise,
    });
  }
  return { steps, rise, half, boxes };
}

/**
 * What one stands on where steps lead to a door: for whoever is about there (`heightOnFloors`) and for the walker (`createPrismField`).
 *
 * @param {object} row A row of `buildFitting` in the world; one that is no `doorSteps` has none.
 * @returns {{ points: number[][], y0: number, y1: number, floor: true }[]} Prisms, the landing first, then each step.
 */
export function stepFloors(row) {
  if (row.kind !== 'doorSteps') return [];
  const { x, y, z, ax, az, drop = 0.3 } = row,
    at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out];
  return flightOf(row).boxes.map(({ u: [u0, u1], out: [o0, o1], top }) => ({
    ...{ points: [at(u0, o0), at(u0, o1), at(u1, o1), at(u1, o0)], floor: true },
    ...{ y0: y - drop - SUNK, y1: y + top },
  }));
}

/** Their makers by name, each told `faces`, its frame set, and the row it was asked for by. */
export const HOUSE_FITTINGS = Object.freeze({
  /** The number of a house in raised figures, `high` metres, its middle where the row stands. */
  houseNumber(faces, { text, high = 0.55, colour = 0xd2532a, pen = 0.2 }) {
    faces.use(SURFACE.paint, C(colour), 0.25);
    const u = (-textWidth(text) * high) / 2;
    // thick as a board: what is behind is seen from the side
    for (const out of [0.014, 0.022, 0.03]) layWriting(faces, text, { u, v: -high / 2, high, out, pen, steps: 14 });
  },
  /**
   * A landing before a door and the steps from it down to the ground, `drop` metres lower: straight out, or along the wall to the `side` -1 or 1. `wide` and `deep` are the landing's; `rail` is the
   * colour of its railing, which it has where one could fall: over half a metre of steps, or `isHigh` over the ground beside it.
   */
  doorSteps(faces, { wide = 2.4, deep = 1.5, drop = 0.3, side = 0, isHigh = drop >= 0.5, colour = 0xb9b3a6, rail = 0x25282a }) {
    const { steps, rise, half, boxes } = flightOf({ wide, deep, drop, side });
    faces.use(SURFACE.concrete, C(colour), 0.6);
    for (const { u, out, top } of boxes) faces.slab(u, [-drop - SUNK, top], out, SIDE.noBack);
    if (!isHigh && drop < 0.5) return;
    faces.use(SURFACE.metal, C(rail), 0.4);
    const long = (steps - 1) * TREAD,
      low = -0.02 - (steps - 1) * rise,
      top = -0.02,
      edge = deep - 0.06;
    if (side) {
      if (long) railing(faces, [side * half, top, edge], [side * (half + long), low, edge]);
      railing(faces, [-side * (half - 0.05), top, edge], [side * half, top, edge]);
      railing(faces, [-side * (half - 0.05), top, 0.05], [-side * (half - 0.05), top, edge]);
    } else
      for (const u of [0.05 - half, half - 0.05]) {
        railing(faces, [u, top, 0.05], [u, top, deep]);
        if (long) railing(faces, [u, top, deep], [u, low, deep + long]);
      }
  },
  /** A porch over a door: a roof of hollow tiles that falls to three sides, on two round columns, `wide` and `deep` metres, its eave `high` over the floor and `rise` more at the wall. */
  tiledPorch(faces, { wide = 4.4, deep = 2.4, high = 2.75, rise = 0.95, colour = 0xa85c43, plaster = 0xd9ccb4, edge = 0xc9c8c2 }) {
    const half = wide / 2,
      over = 0.45,
      [side, front] = [half + over, deep + over],
      inner = Math.max(0.3, side - front),
      up = high + 0.16,
      tiles = Math.hypot(front, rise);
    faces.use(SURFACE.pantiles, C(colour), 0.45);
    faces.face([[-side, up, front], [side, up, front], [-inner, up + rise, 0], [inner, up + rise, 0]], [[-side, 0], [side, 0], [-inner, tiles], [inner, tiles]]); // prettier-ignore
    for (const s of [-1, 1]) {
      const [a, b, c] = [[s * side, up, s > 0 ? front : 0], [s * side, up, s > 0 ? 0 : front], [s * inner, up + rise, 0]]; // prettier-ignore
      faces.face([a, b, c, c], [[0, 0], [front, 0], [s > 0 ? front : 0, tiles], [s > 0 ? front : 0, tiles]]); // prettier-ignore
      faces.bar([s * side, up + 0.02, front], [s * inner, up + rise + 0.02, 0], 0.07);
    }
    faces.use(SURFACE.paint, C(edge), 0.3);
    faces.slab([-side, side], [high, up], [0, front], SIDE.all - SIDE.top);
    faces.use(SURFACE.render, C(plaster), 0.25);
    for (const s of [-1, 1]) faces.turned([s * (half - 0.35), -SUNK, deep - 0.3], [[0.24, 0], [0.24, SUNK + 0.1], [0.19, SUNK + 0.14], [0.17, SUNK + high]], { sides: 18 }); // prettier-ignore
  },
  /** Slanting timbers from a wall up to the edge of a broad eave, `long` metres of them to the right, `every` so many metres, reaching `out`; the row stands at the underside of the eave. */
  eaveStruts(faces, { long, every = 2.6, out = 0.85, down = 0.75, colour = 0x4b3222, thick = 0.075 }) {
    const count = Math.max(1, Math.round(long / every));
    faces.use(SURFACE.wood, C(colour), 0.55);
    for (let i = 0; i < count; i++) {
      const u = (long * (i + 0.5)) / count + 0.03; // beside the side of a window, not in its plane
      faces.bar([u, -down, 0], [u, -0.09, out], thick);
      faces.slab([u - thick, u + thick], [-0.1, -0.004], [0, out + 0.12], SIDE.all);
    }
  },
  /** A round rain pipe `high` metres up a wall from a shoe at its foot, held by clamps; at its head it bends out to a gutter `reach` metres before the wall. */
  rainPipe(faces, { high, reach = 0, colour = 0xd9d7d0, thick = 0.045 }) {
    const out = 0.09,
      neck = reach ? Math.min(0.55, reach) : 0;
    faces.use(SURFACE.metal, C(colour), 0.5);
    pipe(faces, [0, 0.06, out], [0, high - neck, out], thick, 9);
    pipe(faces, [0, -0.02, out + 0.13], [0, 0.09, out], thick, 9);
    if (reach) {
      pipe(faces, [0, high - neck - 0.02, out], [0, high - 0.1, reach], thick, 9);
      pipe(faces, [0, high - 0.13, reach], [0, high, reach], thick, 9);
    }
    for (let v = 0.5; v < high - neck; v += 2.1)
      faces.slab([-thick - 0.012, thick + 0.012], [v, v + 0.04], [0, out + thick + 0.008], SIDE.noBack);
  },
  /** Cables along a wall, `long` metres to the right, clipped here and there and hanging between, one of them running down its end by `down` metres. */
  wallCables(faces, { long, down = 0, colour = 0x8f8d88, pick = 0.5 }) {
    const random = mulberry32(Math.floor(pick * 1e6) + 7),
      clips = Math.max(2, Math.round(long / 2.2));
    faces.use(SURFACE.paint, C(colour), 0.4);
    for (const lower of [0, 0.05]) {
      for (let i = 0; i < clips; i++) {
        const [from, to] = [(long * i) / clips, (long * (i + 1)) / clips],
          sag = 0.03 + 0.1 * random();
        let last = [from, -lower, 0.022];
        for (let k = 1; k <= 5; k++) {
          const next = [from + ((to - from) * k) / 5, -lower - sag * Math.sin((k / 5) * Math.PI), 0.022];
          faces.bar(last, next, 0.007);
          last = next;
        }
      }
    }
    if (down) faces.bar([long, 0, 0.022], [long, -down, 0.022], 0.007);
  },
  /**
   * Panels that make current of the sun, flat on the slope of a roof: the row stands at the top of the wall under its eave, and the slope goes up behind it by `slope` metres a metre. `rows`, from the
   * lowest up: `along` the wall and `up` from it on the level its first one begins, metres, and how many it has, each `wide` and `long`.
   */
  slopePanels(faces, { slope, rows, wide = 1, long = 1.65, glass = 0x141d33, colour = 0xb9bdc0 }) {
    const run = long / Math.hypot(1, slope),
      half = FRAME / 2,
      // over the tiles, and what lies nearer the wall is lower
      at = (u, up) => [u, slope * up + ON_TILES, -up],
      sheet = (u0, u1, up0, up1) => faces.face([at(u0, up0), at(u1, up0), at(u0, up1), at(u1, up1)]);
    faces.use(SURFACE.metal, C(colour), 0.3);
    for (const { along, up, count } of rows) {
      const end = along + count * wide;
      for (const edge of [up, up + run - FRAME]) sheet(along - half, end + half, edge, edge + FRAME);
      for (let i = 0; i <= count; i++) sheet(along + i * wide - half, along + i * wide + half, up + FRAME, up + run - FRAME);
      // its lower edge, seen from the ground
      const [, high, out] = at(0, up);
      faces.face([[along - half, high - ON_TILES + 0.02, out], [end + half, high - ON_TILES + 0.02, out], [along - half, high, out], [end + half, high, out]]); // prettier-ignore
    }
    faces.use(SURFACE.metal, C(glass), 0.1);
    for (const { along, up, count } of rows)
      for (let i = 0; i < count; i++) sheet(along + i * wide + half, along + (i + 1) * wide - half, up + FRAME, up + run - FRAME);
  },
  /** An aerial on a roof: a pole `high` metres with its rods, and a `dish` on its foot where told. */
  roofAerial(faces, { high = 2.4, dish = false, colour = 0x9a9d9c }) {
    faces.use(SURFACE.metal, C(colour), 0.5);
    pipe(faces, [0, -0.6, 0], [0, high, 0], 0.022, 6);
    faces.bar([-0.55, high - 0.12, 0], [0.6, high - 0.12, 0], 0.011);
    for (let i = 0; i < 7; i++) {
      const u = -0.5 + i * 0.17,
        half = 0.34 - i * 0.026;
      faces.bar([u, high - 0.12, -half], [u, high - 0.12, half], 0.006);
    }
    if (dish) hangDish({ walls: faces, dress: { seed: faces.seed } }, 0, Math.min(0.75, high / 2));
  },
});
