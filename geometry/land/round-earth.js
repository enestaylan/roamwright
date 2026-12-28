/**
 * Earth heaped or dug round a middle, as rows of points (geometry/land/earth-forms.js lays them): a barrow, a hill with a level top, a bowl a blast
 * has left, a patch of ground a little higher than the land's. Each follows the ground it lies on and goes under it at its edge.
 *
 * ```js
 * import { bowlRows, domeRows } from 'roamwright/geometry/land/round-earth.js';
 *
 * const ground = (x, z) => 0.05 * x;
 * const barrow = domeRows({ x: 0, z: 0, wide: 9, height: 2.2, ground });
 * const crater = bowlRows({ x: 20, z: 0, wide: 7, ground, rings: [[0.5, 0.1], [0.8, 0.5], [1, -0.2]] });
 * ```
 *
 * @level part
 * @need a barrow, the crater of a blast, a pit that burned, a low hill with a flat top
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';

/** Rows round a middle: each a ring, closed by its first point again, `[share of the radius, height over the ground]`. */
function ringsAbout({ x, z, radius, rings, round, ground, stretch = 1, turn = 0 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return rings.map(([share, height]) =>
    Array.from({ length: round + 1 }, (_, j) => {
      const a = ((j % round) / round) * TAU,
        out = radius(a) * share,
        [lx, lz] = [Math.cos(a) * out, Math.sin(a) * out * stretch],
        [wx, wz] = [x + lx * cos - lz * sin, z + lx * sin + lz * cos];
      return [wx, height(ground(wx, wz)), wz];
    }),
  );
}

/**
 * The rows of a mound, round or drawn out, highest in its middle and easing into the ground: a barrow.
 *
 * @param {object} options Metres.
 * @param {number} options.x Its middle; `z` likewise.
 * @param {number} options.z
 * @param {number} options.wide Its radius along its own x.
 * @param {number} options.height
 * @param {(x: number, z: number) => number} options.ground
 * @param {number} [options.stretch=1] Its other radius, as a share of that.
 * @param {number} [options.turn=0] Radians.
 * @param {number} [options.rings=6]
 * @param {number} [options.round=20] Points round it.
 * @returns {number[][][]}
 */
export function domeRows({ x, z, wide, height, ground, stretch = 1, turn = 0, rings = 6, round = 20 }) {
  return ringsAbout({
    ...{ x, z, round, ground, stretch, turn, radius: () => wide },
    rings: Array.from({ length: rings + 1 }, (_, i) => {
      const share = i / rings,
        rise = i === rings ? -0.25 : height * Math.cos((Math.PI / 2) * share) ** 2;
      return [i ? share : 0.06 / wide, land => land + rise];
    }),
  });
}

/**
 * The rows of a hill with a level top, its sides easing down onto a slope: a tel under drifted sand.
 *
 * @param {object} options Metres.
 * @param {number} options.x Its middle; `z` likewise.
 * @param {number} options.z
 * @param {(angle: number) => number} options.radius How far its brow is from the middle at a bearing.
 * @param {number} options.level Its top's height.
 * @param {(x: number, z: number) => number} options.ground
 * @param {number} [options.foot=2.04] How far out its foot is, times that radius.
 * @param {number} [options.round=48] Points round it.
 * @returns {number[][][]}
 */
export function flatHillRows({ x, z, radius, level, ground, foot = 2.04, round = 48 }) {
  const top = [0.04, 0.38, 0.72, 0.94],
    side = [0.19, 0.44, 0.71, 1].map(share => lerp(top.at(-1), foot, share));
  return ringsAbout({
    ...{ x, z, radius, round, ground },
    rings: [
      ...top.map(share => [share, land => Math.max(land + 0.18, level)]),
      ...side.map((share, k) => {
        const eases = Math.cos((Math.PI / 2) * ((k + 1) / side.length)) ** 2;
        return [share, land => (k === side.length - 1 ? land - 0.35 : lerp(land - 0.1, Math.max(land + 0.15, level), eases))];
      }),
    ],
  });
}

/**
 * The rows of a patch of ground that lies higher than the land's own by what it is told at each place, its edge under the ground.
 *
 * @param {object} options Metres.
 * @param {[number, number]} options.x Its two sides, and
 * @param {[number, number]} options.z its two ends.
 * @param {(x: number, z: number) => number} options.lift How much higher it is at a place.
 * @param {(x: number, z: number) => number} options.ground
 * @param {number} [options.step=1.5] Between two points of it.
 * @param {number} [options.sunk=0.25] How far its edge is under the ground.
 * @returns {number[][][]}
 */
export function liftedRows({ x: [x0, x1], z: [z0, z1], lift, ground, step = 1.5, sunk = 0.25 }) {
  const across = Math.round((x1 - x0) / step),
    along = Math.round((z1 - z0) / step);
  return Array.from({ length: along + 1 }, (_, i) =>
    Array.from({ length: across + 1 }, (_, j) => {
      const x = x0 + j * step,
        z = z0 + i * step,
        edge = i === 0 || i === along || j === 0 || j === across;
      return [x, ground(x, z) + (edge ? -sunk : lift(x, z)), z];
    }),
  );
}

/**
 * The rows of a bowl with a rim, as a blast leaves one: spokes from its middle out, no two of a length. Which ring a point is of is its place in its row.
 *
 * @param {object} options Metres.
 * @param {number} options.x Its middle; `z` likewise.
 * @param {number} options.z
 * @param {number} options.wide Its radius.
 * @param {(x: number, z: number) => number} options.ground
 * @param {[number, number][]} options.rings From its middle out: `[share of the radius, height over the ground]`.
 * @param {number} [options.middle=0] How high over the ground its middle is.
 * @param {number} [options.round=24] How many spokes.
 * @param {() => number} [options.chance]
 * @returns {number[][][]}
 */
export function bowlRows({ x, z, wide, ground, rings, middle = 0, round = 24, chance = mulberry32(1) }) {
  const long = Array.from({ length: round }, () => 0.85 + chance() * 0.3),
    reach = i => (long[(i + round - 1) % round] + long[i] * 2 + long[(i + 1) % round]) / 4;
  return Array.from({ length: round + 1 }, (_, i) => {
    const a = ((i % round) / round) * TAU,
      at = share => [x + Math.cos(a) * wide * share, z + Math.sin(a) * wide * share];
    return [[0, middle], ...rings].map(([share, height]) => {
      const [px, pz] = at(share * reach(i % round));
      return [px, ground(px, pz) + height, pz];
    });
  });
}
