/**
 * What lies loose on open ground, laid piece by piece on whatever shape the ground has: the prints of those who walked or rode over it, grit and cinders,
 * and the broken slabs round the lip of a hole. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of
 * `createRemains` (`geometry/props/remains.js`), which draw thousands of them as one.
 *
 * ```js
 * import { createUnitShapes } from 'roamwright';
 * import { layFootprints, strewGrit } from 'roamwright/geometry/land/ground-litter.js';
 * import { createRemains } from 'roamwright/geometry/props/remains.js';
 * import { gravelStone } from 'roamwright/geometry/stones/stones.js';
 *
 * const ground = (x, z) => 0.2 * Math.sin(x) * Math.cos(z),
 *   pieces = createRemains();
 * strewGrit(pieces, { shape: gravelStone(), count: 400, area: [-10, -10, 10, 10], ground });
 * layFootprints(pieces, { shape: createUnitShapes().sph, line: [[0, 8], [1, 0], [0, -8]], ground, seed: 2 });
 * console.log(pieces.count);
 * ```
 *
 * @level part
 * @need footprints, a great beast's clawed tracks or a horse's hoofprints in dust, ash or snow; grit and cinders over a plain; the broken edge of a hole
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { along, wayThrough } from '../../math/plane/ways.js';
import { C, TRS } from '../builder/primitives.js';

const withinArea =
  ([x0, z0, x1, z1], chance) =>
  () => [x0 + (x1 - x0) * chance(), z0 + (z1 - z0) * chance()];

// Anywhere along a way, and across it more towards its edges, where feet have not swept it.
function alongWay(line, wide, chance) {
  const pieces = line.slice(1).map((to, i) => ({ from: line[i], to, long: Math.hypot(to[0] - line[i][0], to[1] - line[i][1]) })),
    whole = pieces.reduce((sum, { long }) => sum + long, 0);
  return () => {
    let gone = chance() * whole;
    const piece = pieces.find(({ long }) => (gone -= long) <= 0) ?? pieces.at(-1),
      { from, to, long } = piece,
      [ux, uz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
      ahead = long + Math.min(0, gone),
      [x, z] = [from[0] + ux * ahead, from[1] + uz * ahead],
      aside = (chance() < 0.5 ? -1 : 1) * ((typeof wide === 'function' ? wide(x, z) : wide) / 2) * (1 - chance() ** 3);
    return [x - uz * aside, z + ux * aside];
  };
}

// What a sole presses in, by the sole's length: how far outward of its middle and ahead of it, how broad and how long. A shoe's heel and ball; a bare
// foot's heel, its outer edge, its ball, and the toes from the great one outward.
const SHOD = [
    [0, -0.27, 0.36, 0.44],
    [0, 0.18, 0.43, 0.62],
  ],
  BARE = [
    [0, -0.32, 0.3, 0.38],
    [0.08, -0.04, 0.22, 0.52],
    [0, 0.21, 0.42, 0.28],
    [-0.13, 0.42, 0.14, 0.19],
    [-0.02, 0.44, 0.1, 0.14],
    [0.06, 0.42, 0.09, 0.12],
    [0.13, 0.38, 0.08, 0.11],
    [0.19, 0.33, 0.07, 0.09],
  ];

/**
 * Strews small stones, cinders, needles or splinters over an area, along a way or wherever a function says, more of them small than large.
 *
 * @param {{ add: Function }} sink
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across.
 * @param {number} options.count How many are drawn by chance; those in the way of `but` are left out.
 * @param {[number, number, number, number]} [options.area] From `[x, z]` to `[x, z]`.
 * @param {number[][]} [options.line] In place of an area, a trodden way of `[x, z]` points: more of it lies towards its edges.
 * @param {number | ((x: number, z: number) => number)} [options.wide=2.5] The breadth of that way, or what it is there.
 * @param {(chance: () => number, i: number) => [number, number] | null} [options.spot] In place of both, where the next one lies: along a
 *   shore, about a hill, down a slope; null leaves it out.
 * @param {(x: number, z: number) => number} options.ground The height of the ground.
 * @param {(x: number, z: number) => boolean} [options.but] Where none may lie.
 * @param {[number, number] | ((x: number, z: number, i: number) => [number, number])} [options.size=[0.02, 0.12]] The smallest and the
 *   largest, or what they are there: smaller by a path, larger far from it.
 * @param {number} [options.rare=2] How seldom the large ones are: 1 as often as the small, 4 hardly any.
 * @param {number | [number, number]} [options.high=0.68] How high each is, times its breadth, or from the flattest to the steepest: little for
 *   what is trodden into the ground.
 * @param {number} [options.deep=0.82] How far it goes the other way, times its breadth: 3 and more for a needle or a splinter.
 * @param {number} [options.sunk=0] How much of its height lies under the ground's own.
 * @param {number} [options.tip=1] How far one may be tipped over, radians: 0 for what lies flat, as dust, petals or leaves do.
 * @param {number[]} [options.colors] Taken by turns.
 * @param {number} [options.vary=0.28] How far the tone of one may be from another's.
 * @param {(stone: { x: number, z: number, r: number }) => void} [options.block] Told of each one in the way of whoever walks there.
 * @param {number} [options.bars=0.45] How high one has to be for that, metres.
 * @param {number} [options.seed=1]
 */
export function strewGrit(
  sink,
  {
    shape,
    count,
    area,
    line,
    wide = 2.5,
    spot,
    ground,
    but,
    size = [0.02, 0.12],
    rare = 2,
    high = 0.68,
    deep = 0.82,
    sunk = 0,
    tip = 1,
    colors = [0x6a6258],
    vary = 0.28,
    block,
    bars = 0.45,
    seed = 1,
  },
) {
  const chance = mulberry32(seed),
    somewhere = spot ?? (line ? alongWay(line, wide, chance) : withinArea(area, chance)),
    [flat, steep] = typeof high === 'number' ? [high, high] : high;
  for (let i = 0; i < count; i++) {
    const at = somewhere(chance, i);
    if (!at) continue;
    const [x, z] = at,
      [small, large] = typeof size === 'function' ? size(x, z, i) : size,
      across = small + (large - small) * chance() ** rare,
      turn = chance() * TAU,
      tipped = chance() * tip,
      up = across * (flat === steep ? flat : lerp(flat, steep, chance()));
    if (but?.(x, z)) continue;
    sink.add(
      shape,
      C(colors[i % colors.length], vary, chance),
      TRS(x, ground(x, z) - sunk * up, z, across, up, across * deep, turn, tipped),
    );
    if (up > bars) block?.({ x, z, r: (across * Math.max(1, deep)) / 2 });
  }
}

/**
 * Where the feet of somebody came down on their way along a line, left and right by turns.
 *
 * @param {number[][]} line `[x, z]` metres.
 * @param {object} [options]
 * @param {number} [options.step=0.68] From one footfall to the next.
 * @param {number} [options.apart=0.24] From the left foot's track to the right one's.
 * @param {number} [options.wander=0.18] How far the way goes to either side of the line.
 * @param {number} [options.seed=1]
 * @returns {Array<{ x: number, z: number, turn: number, side: 1 | -1 }>} `turn` is the way it points, radians from +z towards +x.
 */
export function footfalls(line, { step = 0.68, apart = 0.24, wander = 0.18, seed = 1 } = {}) {
  const chance = mulberry32(seed),
    phase = chance() * TAU,
    falls = [];
  let gone = 0, // along the whole line
    next = step / 2;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    for (; next < gone + long; next += step) {
      const share = (next - gone) / long,
        side = falls.length % 2 ? 1 : -1,
        aside = side * (apart / 2) + wander * Math.sin(next * 0.28 + phase);
      falls.push({
        x: ax + (bx - ax) * share + uz * aside,
        z: az + (bz - az) * share - ux * aside,
        turn: Math.atan2(ux, uz) + side * 0.12 + (chance() - 0.5) * 0.1,
        side,
      });
    }
    gone += long;
  }
  return falls;
}

/** A great beast's foot for `layFootprints`: a pad and three long claws before it. */
export const CLAWED_FOOT = Object.freeze([
  [0, -0.17, 0.47, 0.6],
  [-0.28, 0.26, 0.11, 0.36, -0.4],
  [0, 0.34, 0.11, 0.36],
  [0.28, 0.26, 0.11, 0.36, 0.4],
]);

/**
 * Lays the prints of somebody's soles along a line: a ball and a heel each, darker than the ground they are pressed into.
 *
 * @param {{ add: Function }} sink
 * @param {object} options As `footfalls` takes them, and:
 * @param {import('three').BufferGeometry} options.shape A ball a metre across.
 * @param {number[][]} options.line The way, `[x, z]` metres.
 * @param {(x: number, z: number) => number} options.ground The height of the ground.
 * @param {number} [options.long=0.28] A sole's length.
 * @param {boolean} [options.bare=false] A bare foot's, with its toes.
 * @param {readonly number[][]} [options.foot] Any other's: what of it presses into the ground, `[aside, ahead, wide, deep, turn]` as shares of its
 *   length and radians, of a right foot; `CLAWED_FOOT` is one.
 * @param {number} [options.high=0.036] How thick each lies, half of it over the ground less a centimetre: a few millimetres for a wet print on a floor.
 * @param {number} [options.color=0x4b433c]
 * @returns {number} How many steps it was.
 */
export function layFootprints(
  sink,
  { shape, line, ground, long = 0.28, bare = false, foot = bare ? BARE : SHOD, high = 0.036, color = 0x4b433c, ...way },
) {
  const falls = footfalls(line, way);
  for (const { x, z, turn, side } of falls) {
    const tone = C(color, 0.16, mulberry32(Math.round((x + z) * 1000)));
    for (const [aside, ahead, wide, deep, splay = 0] of foot) {
      const px = x + (Math.sin(turn) * ahead + Math.cos(turn) * aside * side) * long,
        pz = z + (Math.cos(turn) * ahead - Math.sin(turn) * aside * side) * long;
      sink.add(shape, tone, TRS(px, ground(px, pz) - 0.01, pz, wide * long, high, deep * long, turn + splay * side));
    }
  }
  return falls.length;
}

// Where the four feet of a horse at a gallop strike in one stride: how far on, as a share of it, and on which side of its line.
const GALLOP = [
    [0, -1],
    [0.09, 1],
    [0.31, -1],
    [0.42, 1],
  ],
  SHOE = 7, // marks to the edge of one shoe
  SHOE_ARC = 0.62; // radians from one to the next

/**
 * Lays the prints of a shod horse that went by at a gallop: the dark edge of each shoe, open behind.
 *
 * @param {{ add: Function }} sink
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape A ball a metre across.
 * @param {number[][]} options.line The way, `[x, z]`.
 * @param {(x: number, z: number) => number} options.ground The height of the ground.
 * @param {number} [options.stride=4.4] From where a foot strikes to where it strikes again.
 * @param {number} [options.apart=0.56] From the left feet's track to the right ones'.
 * @param {number} [options.wide=0.2] Across a shoe.
 * @param {number} [options.high=0.024] How thick each mark lies.
 * @param {number} [options.color=0x544842]
 * @param {number} [options.seed=1]
 * @returns {number} How many prints it left.
 */
export function layHoofprints(
  sink,
  { shape, line, ground, stride = 4.4, apart = 0.56, wide = 0.2, high = 0.024, color = 0x544842, seed = 1 },
) {
  const chance = mulberry32(seed),
    way = wayThrough(line),
    at = {};
  let count = 0;
  for (let gone = 0; gone < way.length; gone += stride)
    for (const [on, side] of GALLOP) {
      const far = gone + on * stride;
      if (far > way.length) continue;
      along(way, far, at);
      const turn = Math.atan2(at.dx, at.dz),
        aside = (side * apart) / 2 + (chance() - 0.5) * 0.08,
        [x, z] = [at.x + Math.cos(turn) * aside, at.z - Math.sin(turn) * aside];
      for (let i = 0; i < SHOE; i++) {
        const angle = turn + (i - (SHOE - 1) / 2) * SHOE_ARC,
          [px, pz] = [x + (Math.sin(angle) * wide) / 2, z + (Math.cos(angle) * wide) / 2];
        sink.add(shape, C(color, 0.15, chance), TRS(px, ground(px, pz), pz, wide * 0.39, high, wide * 0.25, angle));
      }
      count++;
    }
  return count;
}

/**
 * Lays broken slabs flat round the lip of a hole that the ground has, each on the ground where it lies.
 *
 * @param {{ add: Function }} sink
 * @param {object} options Metres.
 * @param {import('three').BufferGeometry} options.shape One of them, a metre across.
 * @param {(x: number, z: number) => number} options.ground
 * @param {number} [options.x=0] The hole's middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} options.wide Across it from lip to lip along x, and `deep` along z.
 * @param {number} options.deep
 * @param {number} [options.out=0.3] How far beyond the lip one may lie.
 * @param {number} [options.count=30]
 * @param {[number, number]} [options.size=[0.45, 0.95]] The smallest and the largest.
 * @param {number} [options.color=0x36312d]
 * @param {number} [options.seed=1]
 */
export function lipStones(
  sink,
  { shape, ground, x = 0, z = 0, wide, deep, out = 0.3, count = 30, size: [small, large] = [0.45, 0.95], color = 0x36312d, seed = 1 },
) {
  const chance = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + (chance() - 0.5) * 0.16,
      px = x + Math.cos(angle) * (wide / 2 + out * chance()),
      pz = z + Math.sin(angle) * (deep / 2 + out * chance()),
      across = small + (large - small) * chance(),
      high = across * (0.24 + 0.16 * chance()),
      along = across * (0.72 + 0.2 * chance());
    sink.add(
      shape,
      C(color, 0.22, chance),
      TRS(px, ground(px, pz) - 0.06, pz, across, high, along, -angle + (chance() - 0.5) * 0.6, (chance() - 0.5) * 0.25),
    );
  }
}
