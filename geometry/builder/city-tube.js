/**
 * Round bars that bend: a handrail that runs on round the turn of a stair, a pipe, the frame of a chair; and the line one follows, its corners rounded. Worker-safe.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { layTube, roundLine } from 'roamwright/geometry/builder/city-tube.js';
 *
 * const faces = new CityFaces().use(SURFACE.wood, [0.4, 0.2, 0.1]);
 * layTube(faces, roundLine([[0, 0.9, 0], [3, 2.4, 0], [3, 2.4, 0.4], [6, 3.9, 0.4]], 0.15), 0.024);
 * ```
 *
 * @level matter
 * @need a round bar that bends without a kink: a handrail round a turn, a pipe, a bent frame
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  farFrom = (a, b) => Math.hypot(...less(a, b)),
  TURN = Math.PI * 2;

/**
 * A line with its corners rounded.
 *
 * @param {number[][]} points `[x, y, z]`, two or more.
 * @param {number} [reach=0.12] Metres before and behind a corner at which it begins to bend; less where its sides are short.
 * @param {number} [bend=0.22] Radians between two points of a bend, about.
 * @returns {number[][]}
 */
export function roundLine(points, reach = 0.12, bend = 0.22) {
  const line = points.filter((point, i) => !i || farFrom(point, points[i - 1]) > 1e-4),
    round = [line[0]];
  for (let i = 1; i + 1 < line.length; i++) {
    const [before, at, after] = [line[i - 1], line[i], line[i + 1]],
      [there, on] = [unit(less(before, at)), unit(less(after, at))],
      turned = Math.PI - Math.acos(Math.max(-1, Math.min(1, there[0] * on[0] + there[1] * on[1] + there[2] * on[2]))),
      short = Math.min(reach, farFrom(before, at) / 2, farFrom(after, at) / 2),
      many = Math.ceil(turned / bend);
    if (many < 2) {
      round.push(at);
      continue;
    }
    // from the one side to the other, drawn to the corner between them: an arc all but a hair
    const weight = Math.cos(turned / 2);
    for (let k = 0; k <= many; k++) {
      const t = k / many,
        parts = [(1 - t) ** 2, 2 * t * (1 - t) * weight, t * t],
        sum = parts[0] + parts[1] + parts[2];
      round.push(at.map((value, axis) => value + (there[axis] * short * parts[0] + on[axis] * short * parts[2]) / sum));
    }
  }
  round.push(line.at(-1));
  return round.filter((point, i) => !i || farFrom(point, round[i - 1]) > 1e-4);
}

/**
 * A round bar along a line, closed at both ends with a dome.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[][]} line `[u, v, out]`, two points or more, of `roundLine` where it is to bend softly.
 * @param {number} radius Half as thick as it is, metres.
 * @param {{ sides?: number, closed?: boolean }} [o] How many faces go round it, 8 unless told; whether its ends are closed.
 */
export function layTube(faces, line, radius, { sides = 8, closed = true } = {}) {
  let aside = null;
  const { ax, az, nx, nz } = faces.frame,
    out = ([along, up, away]) => [ax * along + nx * away, up, az * along + nz * away],
    rings = line.map((at, i) => {
      const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
        way = unit(less(after, before)),
        across = cross(way, [0, 1, 0]);
      // where it runs upright it keeps the side it had
      aside = Math.hypot(...across) > 0.05 ? unit(across) : (aside ?? unit(cross(way, [1, 0, 0])));
      const side = unit(less(aside, way.map(value => value * (aside[0] * way[0] + aside[1] * way[1] + aside[2] * way[2])))); // prettier-ignore
      return { at, way, side, up: cross(way, side), wide: radius, lean: 0 };
    });
  if (closed) {
    // two smaller rings make the dome
    const dome = (ring, sign) => [0.5, 0.95].map(share => ({ ...ring, at: ring.at.map((value, axis) => value + ring.way[axis] * sign * radius * share), wide: radius * Math.sqrt(1 - share * share), lean: sign * share })); // prettier-ignore
    rings.unshift(...dome(rings[0], -1).reverse());
    rings.push(...dome(rings.at(-1), 1));
  }
  let far = 0;
  const put = (corner, { at, way, side, up, wide, lean }, k, along) => {
    const angle = (k / sides) * TURN,
      spoke = side.map((value, axis) => value * Math.cos(angle) + up[axis] * Math.sin(angle)),
      flat = Math.sqrt(1 - lean * lean);
    faces.corner(corner, faces.point(...at.map((value, axis) => value + spoke[axis] * wide)), out(spoke.map((value, axis) => value * flat + way[axis] * lean)), [(k / sides) * TURN * radius, along], [0, 0.9]); // prettier-ignore
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const next = far + farFrom(rings[i].at, rings[i + 1].at);
    for (let k = 0; k < sides; k++) {
      const first = faces.claim();
      put(first, rings[i], k, far);
      put(first + 1, rings[i], k + 1, far);
      put(first + 2, rings[i + 1], k, next);
      put(first + 3, rings[i + 1], k + 1, next);
    }
    far = next;
  }
}

/**
 * A board that lies along the frame, its four long edges rounded as a hand or a plane leaves them: the hand of a parapet, a bench's slat, a shelf's lip.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[]} across Its ends, metres along the frame.
 * @param {number[]} up Its foot and top. @param {number[]} deep Its back and front.
 * @param {{ round?: number, steps?: number }} [o] The radius of its edges, metres, half as much as it is thick at the most; in how many faces each bends.
 */
export function layBoard(faces, [u0, u1], [v0, v1], [back, front], { round = 0.012, steps = 3 } = {}) {
  const radius = Math.min(round, (v1 - v0) / 2, (front - back) / 2),
    // round it from the lower front edge up, over its top to the back and under it
    ring = [[front - radius, v0 + radius, -1], [front - radius, v1 - radius, 0], [back + radius, v1 - radius, 1], [back + radius, v0 + radius, 2]] // prettier-ignore
      .flatMap(([w, v, quarter]) => Array.from({ length: steps + 1 }, (_, i) => {
        const angle = ((quarter + i / steps) * Math.PI) / 2,
          look = [0, Math.sin(angle), Math.cos(angle)];
        return { at: [v + look[1] * radius, w + look[2] * radius], look };
      })); // prettier-ignore
  ring.forEach(({ at: [v, w], look }, i) => {
    const { at, look: on } = ring[(i + 1) % ring.length];
    faces.face([[u0, v, w], [u1, v, w], [u0, at[0], at[1]], [u1, at[0], at[1]]], null, [look, look, on, on]); // prettier-ignore
  });
  // its ends, each a fan about its middle
  const middle = [(v0 + v1) / 2, (back + front) / 2];
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = [ring[i].at, ring[(i + 1) % ring.length].at];
    faces.face([[u1, ...a], [u1, ...middle], [u1, ...b], [u1, ...b]].map(([u, v, w]) => [u, v, w])); // prettier-ignore
    faces.face([[u0, ...middle], [u0, ...a], [u0, ...b], [u0, ...b]]); // prettier-ignore
  }
}
