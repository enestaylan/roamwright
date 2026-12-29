/**
 * Round bars that bend: a handrail that runs on round the turn of a stair, a pipe, the frame of a chair; boards with rounded edges, straight or along a bend; and the line one follows, its
 * corners rounded. Worker-safe.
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
 * @param {number | ((turned: number) => number)} [reach=0.12] Metres before and behind a corner at which it begins to bend, less where its sides are short; or a function of how far it turns there, radians.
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
      short = Math.min(typeof reach === 'function' ? reach(turned) : reach, farFrom(before, at) / 2, farFrom(after, at) / 2),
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

// The outline of a board cut across, as points with the way each looks and how far round it is: from the lower front edge up, over its top to the back and under it.
function edgeOf([v0, v1], [back, front], round, steps) {
  const radius = Math.min(round, (v1 - v0) / 2, (front - back) / 2),
    corners = [[front - radius, v0 + radius, -1], [front - radius, v1 - radius, 0], [back + radius, v1 - radius, 1], [back + radius, v0 + radius, 2]]; // prettier-ignore
  const ring = corners.flatMap(([away, high, quarter]) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = ((quarter + i / steps) * Math.PI) / 2,
        look = [Math.sin(angle), Math.cos(angle)];
      return { at: [high + look[0] * radius, away + look[1] * radius], look };
    }),
  );
  let far = 0;
  const sides = ring.map((point, i) => {
    const next = ring[(i + 1) % ring.length],
      from = far;
    far += Math.hypot(next.at[0] - point.at[0], next.at[1] - point.at[1]);
    return { ...point, next, from, to: far };
  });
  return sides.filter(({ from, to }) => to - from > 1e-6); // half a round follows on another where it is no thicker than its two edges
}

/**
 * A board that lies along the frame, its four long edges rounded as a hand or a plane leaves them: the hand of a parapet, a bench's slat, a shelf's lip.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[]} across Its ends `[u0, u1]`, metres along the frame.
 * @param {number[]} up Its foot and top. @param {number[]} deep Its back and front.
 * @param {{ round?: number, steps?: number }} [o] The radius of its edges, metres, half as much as it is thick at the most; in how many faces each bends.
 */
export const layBoard = (faces, [u0, u1], up, deep, o) => layBentBoard(faces, [[u0, 0, 0], [u1, 0, 0]], up, deep, o); // prettier-ignore

// Where a line that lies level is cut across: at a corner between two sides on the line that halves the angle between them, so much wider.
function cutsOf(line) {
  const ways = line.slice(1).map((to, i) => unit(less(to, line[i]))),
    isClosed = line.length > 3 && farFrom(line[0], line.at(-1)) < 1e-4;
  const cuts = line.map((at, i) => {
    const before = ways[i - 1] ?? (isClosed ? ways.at(-1) : ways[i]),
      after = ways[i] ?? (isClosed ? ways[0] : before),
      way = unit([before[0] + after[0], 0, before[2] + after[2]]);
    return { at, side: [-way[2], way[0]], wide: 1 / Math.max(0.3, way[0] * after[0] + way[2] * after[2]) };
  });
  return { cuts, isClosed };
}

const placeOn = ({ at: [u, v, out], side, wide }, [high, away]) => [u + side[0] * wide * away, v + high, out + side[1] * wide * away],
  lookOn = ({ side }, [high, away]) => [side[0] * away, high, side[1] * away];

/**
 * A sheet along a line that lies level and may bend: the one face of a parapet, of a counter's front, of a kerb. Light runs round its bends as over one face.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[][]} line `[u, v, out]`, two points or more, all at one height, of `roundLine` where it is to bend softly; back at its first point where it goes all round.
 * @param {number[][]} edges Its two edges, `[up, away]` metres off the line, `away` as `out` is on a line along the frame. Of a sheet that looks that way the lower one is told first.
 */
export function laySheet(faces, line, [first, last]) {
  const { cuts } = cutsOf(line),
    long = Math.hypot(last[0] - first[0], last[1] - first[1]),
    looks = [(first[1] - last[1]) / long, (last[0] - first[0]) / long];
  let far = 0;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [near, on] = [cuts[i], cuts[i + 1]],
      next = far + farFrom(near.at, on.at);
    faces.face(
      [placeOn(near, first), placeOn(on, first), placeOn(near, last), placeOn(on, last)],
      [[far, first[0]], [next, first[0]], [far, first[0] + long], [next, first[0] + long]], // prettier-ignore
      [near, on, near, on].map(cut => lookOn(cut, looks)),
    );
    far = next;
  }
}

/**
 * The same board along a line that bends in the level: the hand of a parapet round a gallery's corner or a round stair's well, in one piece. The grain of wood runs along it.
 *
 * @param {import('./city-surface.js').CityFaces} faces What it is added to, in its frame and of what it was last told to use.
 * @param {number[][]} line `[u, v, out]`, two points or more, all at one height, of `roundLine` where it is to bend softly; back at its first point where it goes all round.
 * @param {number[]} up Its foot and top over the line. @param {number[]} deep Its back and front, as `out` is on a line along the frame.
 * @param {{ round?: number, steps?: number }} [o] As `layBoard` takes them.
 */
export function layBentBoard(faces, line, up, deep, { round = 0.012, steps = 3 } = {}) {
  const ring = edgeOf(up, deep, round, steps),
    { cuts, isClosed } = cutsOf(line);
  let far = 0;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [near, on] = [cuts[i], cuts[i + 1]],
      next = far + farFrom(near.at, on.at);
    for (const { at, look: looks, next: beside, from, to } of ring)
      faces.face(
        [placeOn(near, at), placeOn(on, at), placeOn(near, beside.at), placeOn(on, beside.at)],
        [[from, far], [from, next], [to, far], [to, next]], // prettier-ignore
        [lookOn(near, looks), lookOn(on, looks), lookOn(near, beside.look), lookOn(on, beside.look)],
      );
    far = next;
  }
  if (isClosed) return;
  // its ends, each a fan about its middle
  const middle = [(up[0] + up[1]) / 2, (deep[0] + deep[1]) / 2];
  for (const { at, next } of ring) {
    faces.face([at, middle, next.at, next.at].map(point => placeOn(cuts.at(-1), point)));
    faces.face([middle, at, next.at, next.at].map(point => placeOn(cuts[0], point)));
  }
}
