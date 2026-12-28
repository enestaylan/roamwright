/**
 * The walls of a ravine that ends blind: one face of bedded rock up one side, round its closed end and down the other, its top at the edge of the land it was
 * cut in, and what has fallen from it banked along its foot. The land's own ground is its floor.
 *
 * ```js
 * import { createNoise, GeometryBuilder } from 'roamwright';
 * import { gorgeWalls } from 'roamwright/geometry/land/blind-gorge.js';
 *
 * const rock = new GeometryBuilder(), ground = (x, z) => (Math.abs(x) < 10 && z > -60 ? 0 : 9);
 * const { line, scree } = await gorgeWalls(rock, { line: [[0, 0], [2, -30], [0, -60]], apart: 8, ground, noise: createNoise(7).vnoise });
 * ```
 *
 * @level part
 * @need a box canyon, a dead-end ravine, the walls of a quarry on a land with a hollow in it
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { inBreaths } from '../../runtime/frames/in-steps.js';
import { besideLine, wanderingLine } from './heaped-ridges.js';
import { shoreCliffWork } from './shore-cliff.js';

/** The face's look (`shoreCliffWork`). */
export const GORGE_FACE = Object.freeze({
  ...{ step: 2, depth: 0.5, rows: 12, jag: 0.4, bulge: 0.75, lean: 0.22, lip: 4.5, read: 9.5, least: 1.4, tide: 0.25 },
  ...{ grain: 0.71, shift: 9, streaks: 0.14, pocks: 0.08, pit: 0.45 },
  tones: [0xbe9d76, 0xcfae86, 0xa88660, 0xc7a67e, 0xb5936b],
  weed: 0xd0ba92, // the sand at its foot
});

/**
 * @param {{ raw: Function }} rock Takes the face.
 * @param {object} gorge Metres.
 * @param {[number, number][]} gorge.line Its floor's middle, from its mouth to its blind end.
 * @param {number} gorge.apart Half the breadth of its floor.
 * @param {(x: number, z: number) => number} gorge.ground The land's height, the hollow of the gorge in it.
 * @param {(x: number, z: number, seed: number) => number} gorge.noise Smooth noise in 0..1.
 * @param {number} [gorge.seed=991]
 * @param {object} [gorge.look] Any of {@link GORGE_FACE}.
 * @param {() => Promise<void>} [breathe]
 * @returns {Promise<{ line: [number, number][], scree: number[][][] }>} Its floor's middle as laid, for what stands on it; and the rows of what has
 *   fallen, for the land's own earth.
 */
export async function gorgeWalls(rock, { line, apart, ground, noise, seed = 991, look }, breathe = async () => {}) {
  const points = wanderingLine(line, { noise, off: apart * 0.075, seed }),
    [right, left] = [1, -1].map(side => besideLine(points, side * (apart + 1.6))),
    foot = [...right, ...headOf(points, right.at(-1), left.at(-1), apart + 2.5), ...left.toReversed()],
    floor = floorOf(points, ground),
    // the floor is on the line's left all the way; `water` runs under the floor so that the turning end never lifts over it
    face = shoreCliffWork(rock, foot, {
      top: (x, z) => ground(x, z) - 0.12,
      water: (x, z) => floor(x, z) - 1.2,
      look: { ...GORGE_FACE, ...look, seed: seed + 17 },
    });
  await inBreaths(face, breathe);
  await breathe();
  return { line: points, scree: foot.map((_, i) => fallenRow(foot, i, { ground, noise, seed })) };
}

// The arc that closes it, from the end of its right foot to the end of its left.
function headOf(points, [ex, ez], [wx, wz], out) {
  const [cx, cz] = [(ex + wx) / 2, (ez + wz) / 2],
    [tx, tz] = points.at(-2),
    len = Math.hypot(cx - tx, cz - tz) || 1,
    [fx, fz] = [(cx - tx) / len, (cz - tz) / len];
  return Array.from({ length: 5 }, (_, i) => {
    const a = ((i + 1) / 6) * Math.PI,
      [c, s] = [Math.cos(a), Math.sin(a)];
    return [cx + (ex - cx) * c + fx * out * s, cz + (ez - cz) * c + fz * out * s];
  });
}

// The floor's height near a place: the lower of the land's there and of its middle's nearest point.
function floorOf(points, ground) {
  const low = points.map(([x, z]) => ground(x, z));
  return (x, z) => {
    let [best, y] = [Infinity, 0];
    points.forEach(([px, pz], i) => {
      const far = (x - px) ** 2 + (z - pz) ** 2;
      if (far < best) [best, y] = [far, low[i]];
    });
    return Math.min(ground(x, z), y);
  };
}

// What has fallen, across the foot at one of its points: as high as the wall over it has let fall.
function fallenRow(foot, i, { ground, noise, seed }) {
  const [ax, az] = foot[Math.max(0, i - 1)],
    [bx, bz] = foot[Math.min(foot.length - 1, i + 1)],
    [x, z] = foot[i],
    len = Math.hypot(bx - ax, bz - az) || 1,
    [ix, iz] = [(bz - az) / len, -(bx - ax) / len],
    high = Math.max(0, ground(x - ix * 9.5, z - iz * 9.5) - ground(x + ix * 3.5, z + iz * 3.5)),
    bank = clamp((high - 1.8) * 0.26, 0, 2.2) * (0.75 + 0.5 * noise(x * 0.07, z * 0.07, seed + 31));
  return [
    [-1, bank],
    [0.2, bank * 0.58],
    [1.5, bank * 0.22],
    [2.8, -0.25],
  ].map(([out, up]) => {
    const [px, pz] = [x + ix * out, z + iz * out];
    return [px, ground(px, pz) + up, pz];
  });
}
