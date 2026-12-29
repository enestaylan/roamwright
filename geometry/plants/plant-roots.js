/**
 * Living tapering root and limb tubes with recursive branching along wandering 3D paths:
 * smooth twist-free swept tubes that sink gently into ground surfaces and sprout thinner
 * side roots along the parent's path. Pure geometry assembly into a `GB` builder; worker-safe.
 *
 * ```js
 * growRootBranch(into, mulberry32(4), [0.4, 0.1, 0], { direction: [1, 0, 0.2], length: 3, radius: 0.14, color: [0.16, 0.11, 0.07], branches: 2, ground: groundAt });
 * ```
 *
 * @level part
 * @need roots that run over the ground from the foot of a tree
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { wanderingPath } from '../../math/plane/wandering-path.js';
import { sweepTube } from '../shapes/swept-tube.js';

/** Default tip radius as a fraction of the base radius so roots taper to a whip. */
export const ROOT_TIP_SHARE = 0.08;

/**
 * Compute the tapered root radius at normalized distance `fraction` (`0..1`) from the foot.
 *
 * @param {number} base - Foot radius in metres.
 * @param {number} fraction - Normalized position along the root in `[0, 1]`.
 * @param {number} [tipShare=ROOT_TIP_SHARE] - Tip radius as a share of `base`.
 * @returns {number} Radius in metres.
 */
export function rootRadius(base, fraction, tipShare = ROOT_TIP_SHARE) {
  return base * (1 - (1 - tipShare) * Math.pow(fraction, 0.8));
}

/**
 * Sweep one tapering, variably shaded bark tube along `points` into `builder`. When `ground` is
 * supplied, centres crossing below terrain lift to sit half their local radius embedded in soil.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {number[][]} points - Ordered `[x, y, z]` path points in local metres.
 * @param {object} options
 * @param {number} options.baseRadius - Foot radius in metres.
 * @param {[number, number, number]} options.color - Linear RGB bark colour.
 * @param {number} options.sides - Radial segments per ring (at least 3).
 * @param {() => number} options.random - Deterministic PRNG in `[0, 1)`.
 * @param {((x: number, z: number) => number) | null} [options.ground=null] - Optional local ground elevation sampler `(x, z) => y` in metres.
 */
export function buildRootTube(builder, points, { baseRadius, color, sides, random, ground = null }) {
  sweepTube(builder, points, {
    sides,
    clockwise: true,
    radius: fraction => rootRadius(baseRadius, fraction),
    color,
    shade: () => 0.86 + 0.28 * random(),
    centerY: ground ? (point, radius) => Math.max(point[1], ground(point[0], point[2]) - radius * 0.5) : null,
  });
}

/**
 * Grow a wandering tapering root or limb from `from` along `direction` for `length` metres,
 * recursively sprouting `branches` thinner side roots up to `depth` generations deep.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {() => number} random - Deterministic PRNG in `[0, 1)`.
 * @param {[number, number, number]} from - Start position `[x, y, z]` in local metres.
 * @param {object} options
 * @param {[number, number, number]} options.direction - Initial heading vector `[dx, dy, dz]`.
 * @param {number} options.length - Path length in metres.
 * @param {number} options.radius - Foot radius in metres.
 * @param {[number, number, number]} options.color - Linear RGB bark colour.
 * @param {number} [options.step=1] - Step length in metres between path samples.
 * @param {number} [options.curl=0.5] - Lateral wander amplitude per step.
 * @param {((point: number[], fraction: number) => number[]) | null} [options.pull=null] - Optional steering bias vector callback.
 * @param {number} [options.sides=6] - Radial segments for thicker roots.
 * @param {number} [options.branches=0] - Number of child branches sprouting from this stem.
 * @param {number} [options.share=0.5] - Child length share of remaining parent length.
 * @param {number} [options.depth=1] - Remaining recursion depth.
 * @param {((x: number, z: number) => number) | null} [options.ground=null] - Optional ground elevation sampler `(x, z) => y` in metres.
 * @param {number} [options.minR=0.03] - Minimum child foot radius in metres.
 * @param {number} [options.rise=0] - Upward bias added to child branch headings.
 * @param {number[][] | null} [options.tips=null] - Optional array collecting every root tip `[x, y, z]`.
 * @returns {number[][]} Main stem path points.
 */
export function growRootBranch(builder, random, from, { direction, length, radius, color, ...options }) {
  const {
    step = 1,
    curl = 0.5,
    pull = null,
    sides = 6,
    branches = 0,
    share = 0.5,
    depth = 1,
    ground = null,
    minR = 0.03,
    rise = 0,
  } = options;
  const pts = wanderingPath(random, from, direction, length, { step, curl, pull, persistence: 0.6, verticalScale: 0.6 });
  buildRootTube(builder, pts, { baseRadius: radius, color, sides: radius < 0.12 ? Math.max(4, sides - 2) : sides, random, ground });
  if (options.tips) options.tips.push(pts[pts.length - 1]);
  if (depth <= 0) return pts;
  for (let k = 0; k < branches; k++) {
    const i = 1 + Math.floor((0.15 + 0.6 * random()) * (pts.length - 2));
    const along = i / (pts.length - 1);
    const branchRadius = rootRadius(radius, along) * (0.5 + 0.2 * random());
    if (branchRadius < minR || i >= pts.length - 1) continue;
    const here = pts[i];
    const q = pts[i + 1];
    const hl = Math.hypot(q[0] - here[0], q[1] - here[1], q[2] - here[2]) || 1;
    const [hx, hy, hz] = [(q[0] - here[0]) / hl, (q[1] - here[1]) / hl, (q[2] - here[2]) / hl];
    const [ax, ay, az] = Math.abs(hy) < 0.9 ? [-hz, 0, hx] : [1, 0, 0];
    const al = Math.hypot(ax, ay, az);
    const [bx, by, bz] = [hy * az - hz * ay, hz * ax - hx * az, hx * ay - hy * ax];
    const turn = random() * TAU;
    const c = Math.cos(turn) / al;
    const s = Math.sin(turn) / al;
    const d = [hx * 0.8 + (ax * c + bx * s) * 0.9, hy * 0.8 + (ay * c + by * s) * 0.9 + rise, hz * 0.8 + (az * c + bz * s) * 0.9];
    growRootBranch(builder, random, here, {
      direction: d,
      length: length * (1 - along) * share * (0.7 + 0.6 * random()),
      radius: branchRadius,
      color,
      ...options,
      depth: depth - 1,
      branches: Math.max(0, branches - 1),
    });
  }
  return pts;
}
