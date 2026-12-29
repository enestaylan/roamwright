/**
 * The sculpted head's places on a head of any other shape: what is made for the one (hair, geometry/people/person-hair.js) then stands on the
 * other. The other head is measured once, from its middle outward, and a point keeps its height over the skin.
 *
 * ```js
 * const { at, index } = headMesh(2); // or a head of your own, and where its eyes are
 * const { warp, unit } = fitHead({ position: at, index, eyes: [0, 0, 72] });
 * const [x, y, z] = warp([0, 90, 0], [0, 0, 0]); // where a point of the engine's crown lies on it
 * ```
 *
 * @level part
 * @need the engine's hair and beards on a head I made myself
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { EYE } from './head-form.js';
import { headNear } from './head-near.js';

const BACK = [0, 0.24, -0.97], // from between the pupils to the back of the skull: how long that is tells how large a head is
  MIDDLE = [0, 22, -14], // the middle of the sculpted head (millimetres)
  ROUND = 48, // how many ways round it is measured,
  RISE = 24, //   and from its foot to its crown
  REACH = 260, // how far out its skin is looked for (millimetres)
  NECK = 150, //   and past which the sculpted one's is its neck
  LOW = -0.62, // the sine of the lowest way it is measured: below that is the neck
  EDGE = 1e-6, // the share of a triangle past its side that is still it, or a way out would slip between two
  EVEN = 3; // how often what was measured is evened: a nose or an ear is no place for the hair behind it to jump

// How far the sculpted head's skin is from a place within it, on a way out.
function sculptedReach(way, middle = MIDDLE) {
  let gone = 60;
  for (let i = 0; i < 24; i++) gone -= headNear.distance(...middle.map((v, k) => v + way[k] * gone)) * 0.9;
  return gone;
}

// How far a mesh's skin is from a middle, on each of many ways out: the farthest it is met, for a mouth or an eye is hollow; 0 where there is none.
function meshReach({ position, index }, middle, ways) {
  const far = new Float64Array(ways.length),
    count = index ? index.length : position.length / 3;
  for (let t = 0; t < count; t += 3) {
    const [i, j, l] = [0, 1, 2].map(c => (index ? index[t + c] : t + c) * 3),
      [ax, ay, az] = [position[i] - middle[0], position[i + 1] - middle[1], position[i + 2] - middle[2]],
      [ux, uy, uz] = [position[j] - position[i], position[j + 1] - position[i + 1], position[j + 2] - position[i + 2]],
      [vx, vy, vz] = [position[l] - position[i], position[l + 1] - position[i + 1], position[l + 2] - position[i + 2]],
      // of a, u and v two by two: what every way out is measured with
      [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
      [px, py, pz] = [ay * vz - az * vy, az * vx - ax * vz, ax * vy - ay * vx],
      [qx, qy, qz] = [uy * az - uz * ay, uz * ax - ux * az, ux * ay - uy * ax],
      deep = ax * nx + ay * ny + az * nz;
    for (let w = 0; w < ways.length; w++) {
      const [x, y, z] = ways[w],
        flat = x * nx + y * ny + z * nz;
      if (Math.abs(flat) < 1e-15) continue;
      const r = (x * px + y * py + z * pz) / -flat,
        s = (x * qx + y * qy + z * qz) / -flat;
      if (r < -EDGE || s < -EDGE || r + s > 1 + EDGE) continue;
      far[w] = Math.max(far[w], deep / flat);
    }
  }
  return far;
}

/**
 * Fits the sculpted head to another one.
 *
 * @param {object} head
 * @param {ArrayLike<number>} head.position The other head's points, three numbers each, facing z, y up.
 * @param {ArrayLike<number>} [head.index] Its triangles' corners; every three points are one without it.
 * @param {number[]} head.eyes Where the middle between its pupils is, in its own measure.
 * @returns {{ warp: function(number[], number[]): number[], unit: number, origin: number[] }} `warp` writes where a point of the sculpted
 *   head (millimetres) lies on the other into its second argument and returns it. A number of it is `unit` long in the other's measure,
 *   counted from `origin`: a giant's hair is as much the coarser as his head is larger.
 */
function fitHead({ position, index = null, eyes }) {
  const [deep] = meshReach({ position, index }, eyes, [BACK]);
  if (!deep) throw new Error('fitHead: no skin behind the eyes; the head must face z with y up, and `eyes` lie within it');
  const pupils = [0, EYE.at[1], EYE.at[2]],
    unit = deep / sculptedReach(BACK, pupils),
    origin = eyes.map((v, k) => v - pupils[k] * unit),
    middle = origin.map((v, k) => v + MIDDLE[k] * unit),
    grown = new Float64Array((ROUND + 1) * (RISE + 1)),
    at = (i, j) => j * (ROUND + 1) + i,
    ways = Array.from(grown, (_, n) => {
      const up = lerp(LOW, 1, Math.floor(n / (ROUND + 1)) / RISE),
        flat = Math.sqrt(Math.max(0, 1 - up * up)),
        turn = ((n % (ROUND + 1)) / ROUND) * Math.PI * 2;
      return [Math.sin(turn) * flat, up, Math.cos(turn) * flat];
    });
  meshReach({ position, index }, middle, ways).forEach((reach, n) => {
    const [long, own] = [reach / unit, sculptedReach(ways[n])];
    grown[n] = long > 0 && long < REACH && own < NECK ? long - own : NaN;
  });
  // a way on which nothing was met takes what is measured above it, or the crown's what is below
  for (let i = 0; i <= ROUND; i++) {
    for (let j = RISE - 1; j >= 0; j--) if (Number.isNaN(grown[at(i, j)])) grown[at(i, j)] = grown[at(i, j + 1)];
    for (let j = 1; j <= RISE; j++) if (Number.isNaN(grown[at(i, j)])) grown[at(i, j)] = grown[at(i, j - 1)] || 0;
  }
  for (let round = 0; round < EVEN; round++) {
    const was = grown.slice();
    for (let j = 0; j <= RISE; j++)
      for (let i = 0; i <= ROUND; i++) {
        const [left, right] = [(i + ROUND - 1) % ROUND, (i + 1) % ROUND];
        grown[at(i, j)] =
          (2 * was[at(i, j)] + was[at(left, j)] + was[at(right, j)] + was[at(i, Math.max(0, j - 1))] + was[at(i, Math.min(RISE, j + 1))]) /
          6;
      }
  }
  const warp = (p, out) => {
    const d = [p[0] - MIDDLE[0], p[1] - MIDDLE[1], p[2] - MIDDLE[2]],
      long = Math.hypot(...d) || 1,
      u = ((Math.atan2(d[0], d[2]) / (Math.PI * 2) + 1) % 1) * ROUND,
      v = clamp((d[1] / long - LOW) / (1 - LOW), 0, 1) * RISE,
      [i, j] = [Math.min(ROUND - 1, Math.floor(u)), Math.min(RISE - 1, Math.floor(v))],
      more = lerp(lerp(grown[at(i, j)], grown[at(i + 1, j)], u - i), lerp(grown[at(i, j + 1)], grown[at(i + 1, j + 1)], u - i), v - j);
    for (let k = 0; k < 3; k++) out[k] = p[k] + (d[k] / long) * more;
    return out;
  };
  return { warp, unit, origin };
}

export { fitHead };
