/**
 * A lattice of steel tubes along any line: two chords or three, laced to one another from bay to bay. Straight it is a beam that lamps hang from, bent an arch over a hall, upright a
 * mast. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { archLine, layTruss } from 'roamwright/geometry/towns/lattice-truss.js';
 *
 * const faces = new CityFaces();
 * layTruss(faces, { line: archLine({ from: [-20, 0, 0], to: [20, 0, 0], rise: 9 }), wide: 1.6, deep: 1.8, bay: 2 });
 * ```
 *
 * A thin tube high up throws no shade one could see on the ground: the sun is no point, and its blur is a hundredth of the way down, thicker than a lace from three metres on. Told
 * a second builder, `laceInto`, a truss lays its laces there, to be drawn without a shadow, while its chords keep theirs.
 *
 * @level part
 * @need a lattice girder, a truss, a steel arch over a stage or a stand, a lattice mast, a beam for stage lamps
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';
import { SURFACE, wallFrame } from '../builder/city-surface.js';
import { layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';

/** What a truss is that does not say; metres. */
export const LATTICE_TRUSS = Object.freeze({
  wide: 1.2, // between its two upper chords
  deep: 1.2, // from them down to the third
  bay: 1.5, // from one post to the next
  chord: 0.08, // half as thick as its chords are
  lace: 0.035, // and its laces
  chords: 3, // or 2, one over the other: a flat one
  isUpright: false, // whether the third chord lies over the two and not under them
  sides: 6, // faces round a chord; a lace has two fewer
  steel: Object.freeze({ surface: 'metal', colour: 0xc6c9ca, wear: 0.35 }),
});

/**
 * An arch from foot to foot, a piece of a circle.
 *
 * @param {object} o
 * @param {number[]} o.from `[x, y, z]`. @param {number[]} o.to
 * @param {number} o.rise Metres of its crown over the line between its feet.
 * @param {number[]} [o.lean=[0, 0, 0]] How far its crown stands out of the upright: `[x, y, z]`, metres.
 * @param {number} [o.parts=48] How many pieces.
 * @returns {number[][]} `parts + 1` points.
 */
export function archLine({ from, to, rise, lean = [0, 0, 0], parts = 48 }) {
  const half = Math.hypot(to[0] - from[0], to[2] - from[2]) / 2,
    radius = (half * half + rise * rise) / (2 * rise),
    sweep = Math.atan2(half, radius - rise);
  return Array.from({ length: parts + 1 }, (_, i) => {
    const angle = -sweep + (2 * sweep * i) / parts,
      share = (Math.sin(angle) * radius) / half / 2 + 0.5,
      up = Math.cos(angle) * radius - (radius - rise),
      out = up / rise;
    return from.map((value, axis) => value + (to[axis] - value) * share + lean[axis] * out + (axis === 1 ? up : 0));
  });
}

// Points at even steps along a line.
function evenly(line, step) {
  const run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(...line[i].map((value, axis) => value - line[i - 1][axis])));
  const count = Math.max(2, Math.round(run.at(-1) / step));
  let k = 1;
  return Array.from({ length: count + 1 }, (_, i) => {
    const far = (run.at(-1) * i) / count;
    while (k + 1 < line.length && far > run[k]) k++;
    const share = (far - run[k - 1]) / (run[k] - run[k - 1]);
    return line[k - 1].map((value, axis) => value + (line[k][axis] - value) * share);
  });
}

/**
 * Lays it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to.
 * @param {Partial<typeof LATTICE_TRUSS> & { line: number[][], up?: number[], taper?: (share: number) => number }} truss `line`, `[x, y, z]` points along the middle between its upper
 *   chords; `up`, which way is up across it, `[0, 1, 0]`; `taper`, how large it is at a share of its length, 1 unless given: a foot comes to a point.
 * @param {import('../builder/city-surface.js').CityFaces} [truss.laceInto=faces] What its laces are added to: another builder than its chords' for a mesh that casts no shadow.
 * @returns {{ chords: number[][][] }} The points of each chord, the third last: what hangs from it is tied there.
 */
export function layTruss(faces, { line, up = [0, 1, 0], taper = () => 1, laceInto = faces, ...options }) {
  const { wide, deep, bay, chord, lace, chords: count, isUpright, sides, steel } = { ...LATTICE_TRUSS, ...options },
    points = evenly(line, bay),
    rings = points.map((point, i) => {
      const before = points[Math.max(0, i - 1)],
        after = points[Math.min(points.length - 1, i + 1)],
        way = unit(after.map((value, axis) => value - before[axis])),
        side = unit(cross(way, up)),
        over = cross(side, way),
        size = taper(i / (points.length - 1)),
        at = (across, high) => point.map((value, axis) => value + (side[axis] * across + over[axis] * high) * size),
        third = at(0, isUpright ? deep : -deep);
      return count === 2 ? [point, third] : [at(-wide / 2, 0), at(wide / 2, 0), third];
    }),
    lines = rings[0].map((_, k) => rings.map(ring => ring[k]));
  for (const into of new Set([faces, laceInto])) {
    into.place(wallFrame([0, 0], [1, 0], 0).frame);
    into.use(SURFACE[steel.surface], C(steel.colour), steel.wear ?? 0.35, 7);
  }
  for (const points of lines) layTube(faces, points, chord, { sides });
  const thin = { sides: Math.max(3, sides - 2), closed: false },
    pairs = count === 2 ? [[0, 1]] : [[0, 1], [0, 2], [1, 2]]; // prettier-ignore
  rings.forEach((ring, i) => {
    for (const [a, b] of pairs) {
      layTube(laceInto, [ring[a], ring[b]], lace, thin);
      const next = rings[i + 1];
      if (next) layTube(laceInto, i % 2 ? [ring[a], next[b]] : [ring[b], next[a]], lace, thin);
    }
  });
  return { chords: lines };
}
