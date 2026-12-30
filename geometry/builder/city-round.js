/**
 * Round bodies among the faces of a town of today, lying, leaning or standing: a wheel, a can, a pipe on its side, a ring. (What stands upright
 * and is large, a dome or a baluster, is `CityFaces.turned`.) Worker-safe.
 *
 * ```js
 * import { layRing, layRound } from 'roamwright/geometry/builder/city-round.js';
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 *
 * const faces = new CityFaces().use(SURFACE.steel, [0.7, 0.7, 0.7]);
 * layRound(faces, [0, 1, 0], [1, 0, 0], [[0.05, 0], [0.05, 2]]); // a pipe two metres long, lying a metre up
 * layRing(faces, [0, 0.3, 0.5], [0, 0, 1], { radius: 0.3, thick: 0.03 }); // a hoop that looks at who stands before it
 * faces.faces; // 92
 * ```
 *
 * @level matter
 * @need a wheel, a pipe, a can, a hoop or a loaf among the faces of a town
 * @module
 */

import { sidesFor } from '../meshes/round-sides.js';
import { cross, unit } from '../../math/numbers/vectors.js';

const TURN = Math.PI * 2;

// Two ways square to a line and to each other, all of length one, right-handed with it.
function spokesOf(way) {
  const axis = unit(way),
    side = unit(cross(Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], axis));
  return { axis, side, up: cross(axis, side) };
}

/**
 * A body turned about any line of the frame, each stretch of its profile shaded round.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[]} foot `[u, v, out]`: the point of the line from which the profile is counted.
 * @param {number[]} way Which way the line runs, of any length.
 * @param {number[][]} profile `[radius, metres along the line]`, outer sides first to last along it; on the way back it is the inside of a rim.
 * @param {number} [sides] How many faces go round it: as many as it needs to look round from near ({@link geometry/meshes/round-sides!sidesFor | sidesFor}), if not given.
 */
export function layRound(faces, foot, way, profile, sides = sidesFor(Math.max(...profile.map(([radius]) => radius)))) {
  const { axis, side, up } = spokesOf(way),
    spokes = Array.from({ length: sides + 1 }, (_, i) => {
      const angle = (i / sides) * TURN;
      return side.map((n, k) => n * Math.cos(angle) + up[k] * Math.sin(angle));
    }),
    put = (corner, spoke, [radius, height], [out, along], round) => {
      const at = foot.map((n, k) => n + axis[k] * height + spoke[k] * radius);
      faces.corner(corner, faces.point(...at), wayOut(faces, spoke.map((n, k) => n * out + axis[k] * along)), [round * radius, height], [0, 0.8]); // prettier-ignore
    };
  for (let i = 0; i + 1 < profile.length; i++) {
    const [low, high] = [profile[i], profile[i + 1]],
      slope = Math.hypot(high[0] - low[0], high[1] - low[1]) || 1,
      looks = [(high[1] - low[1]) / slope, (low[0] - high[0]) / slope];
    for (let k = 0; k < sides; k++) {
      const first = faces.claim();
      for (let corner = 0; corner < 4; corner++) {
        const step = k + (corner & 1);
        put(first + corner, spokes[step], corner > 1 ? high : low, looks, (step / sides) * TURN);
      }
    }
  }
}

// A way in the frame as one in the world.
const wayOut = ({ frame: { ax, az, nx, nz } }, [along, up, out]) => [ax * along + nx * out, up, az * along + nz * out];

/**
 * A ring, round in its section too.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame.
 * @param {number[]} middle `[u, v, out]` of its hole.
 * @param {number[]} way The line through its hole.
 * @param {object} o
 * @param {number} o.radius From the middle of its hole to the middle of its section, metres.
 * @param {number} o.thick Half as thick as it is.
 * @param {number} [o.round=14] How many pieces go round it.
 * @param {number} [o.sides=6] How many faces go round its section.
 * @param {number[] | null} [o.only=null] Which of those are laid, where the others are hidden: 0 begins at its outer rim and they go on towards the end of `way`; all if not given.
 */
export function layRing(faces, middle, way, { radius, thick, round = 14, sides = 6, only = null }) {
  const { axis, side, up } = spokesOf(way),
    put = (corner, i, j) => {
      const [turn, tilt] = [(i / round) * TURN, (j / sides) * TURN],
        out = side.map((n, k) => n * Math.cos(turn) + up[k] * Math.sin(turn)),
        looks = out.map((n, k) => n * Math.cos(tilt) + axis[k] * Math.sin(tilt)),
        at = middle.map((n, k) => n + out[k] * radius + looks[k] * thick);
      faces.corner(corner, faces.point(...at), wayOut(faces, looks), [turn * radius, tilt * thick], [0, 0.8]);
    };
  const laid = only ?? Array.from({ length: sides }, (_, j) => j);
  for (let i = 0; i < round; i++)
    for (const j of laid) {
      const first = faces.claim();
      for (let corner = 0; corner < 4; corner++) put(first + corner, i + (corner & 1), j + (corner >> 1));
    }
}
