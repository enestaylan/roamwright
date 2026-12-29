/**
 * Straps laid round someone over what they wear: a belt, a baldric. Each is pulled taut, so that it bridges the hollows between the
 * folds and does not sink into them (the hull of what it goes round), and has the thickness and the edges of hide.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, dot, unit } from '../../math/numbers/vectors.js';
import { ROOT } from '../bodies/figure-bones.js';
import { armShare } from './body-build.js';
import { hullOf, reachOut } from '../../math/plane/taut-line.js';

const ROUND = [56, 18], // how many pieces it goes round in, near and far
  COLLAR = 0.016, // metres off the skin that a strap laid on the cloth is held at least where something is worn: a collar is no part of the garment
  SEEN = 0.012, // how near a height the points are taken that tell how wide someone is there
  PROFILE = [
    [-1, -0.4],
    [-1, 0.7],
    [-0.86, 1],
    [0.86, 1],
    [1, 0.7],
    [1, -0.4],
  ]; // its section: across, as a share of half its width, and out, of its thickness

/**
 * How many pieces a strap goes round somebody in.
 *
 * @param {boolean} far Seen from far off.
 * @returns {number}
 */
const piecesRound = far => ROUND[far ? 1 : 0];

/**
 * Where a taut strap goes round someone: a closed line, with the way out at each of its points.
 * @param {object} wearer - garment-sew.js's.
 * @param {ArrayLike<number>} wearer.at Its points, standing at ease, and `normal` the ways out there.
 * @param {ArrayLike<number>} wearer.normal
 * @param {object} wearer.body How far what is worn stands `off` each.
 * @param {object} wearer.net The body's form as it was sculpted.
 * @param {object} wearer.build body-build.js's.
 * @param {{ at: number[], tilt: number[], wide: number, upon?: { made: { at: ArrayLike<number>, base: ArrayLike<number> } }[] }} strap - A point it passes, and the way its breadth runs
 *   there (unit length). `upon`: the garments it is drawn over, where it is to lie on their very cloth and not on the room they were given.
 * @param {number} pieces
 * @returns {{ at: number[], out: number[], up: number[], lean: number }[]} `lean`: how much further out its upper edge goes than its
 *   middle, metres: it lies along the slope of a hip or a belly, and is no hoop round the widest of it.
 */
function lineRound({ at, normal, body, net, build }, { at: through, tilt, wide, upon }, pieces) {
  const up = unit(tilt),
    right = unit(cross(up, [0, 0, 1])),
    fore = cross(right, up),
    flat = [],
    edges = [[], []]; // what its lower part goes round, and its upper
  const goesRound = point => {
    const p = point.map((v, k) => v - through[k]),
      above = dot(p, up);
    if (Math.abs(above) > wide * 0.5 + SEEN) return;
    const place = [dot(p, right), dot(p, fore)];
    if (Math.abs(above) < SEEN) flat.push(place);
    if (Math.abs(above) > wide * 0.5 - SEEN) edges[above > 0 ? 1 : 0].push(place);
  };
  for (let i = 0; i < body.off.length; i++) {
    const q = i * 3;
    if (armShare(net.at[q], net.at[q + 1], build.fem) > 0.3) continue;
    goesRound([0, 1, 2].map(k => at[q + k] + normal[q + k] * (upon ? Math.min(COLLAR, body.off[i]) : body.off[i])));
  }
  for (const { made } of upon ?? [])
    for (let i = 0; i < made.at.length; i += 3)
      if (armShare(made.base[i], made.base[i + 1], build.fem) <= 0.3) goesRound([made.at[i], made.at[i + 1], made.at[i + 2]]);
  if (flat.length < 3) return [];
  const line = hullOf(flat),
    rims = edges.map(edge => (edge.length < 3 ? line : hullOf(edge))),
    middle = [0, 1].map(k => (Math.min(...line.map(p => p[k])) + Math.max(...line.map(p => p[k]))) / 2),
    out = [];
  for (let j = 0; j < pieces; j++) {
    const a = (j / pieces) * Math.PI * 2,
      way = [Math.sin(a), Math.cos(a)];
    const [low, high] = rims.map(rim => reachOut(rim, middle, way));
    out.push([way, Math.max(reachOut(line, middle, way), (low + high) / 2), (high - low) / 2]);
  }
  // the hull's corners eased, as hide goes round them
  const eased = out.map(([, far], j) => (out[(j + pieces - 1) % pieces][1] + 2 * far + out[(j + 1) % pieces][1]) / 4),
    place = j => {
      const [way] = out[j],
        r = Math.max(eased[j], out[j][1]);
      return through.map((v, k) => v + right[k] * (middle[0] + way[0] * r) + fore[k] * (middle[1] + way[1] * r));
    },
    points = out.map((_, j) => place(j));
  return points.map((p, j) => {
    const along = unit(points[(j + 1) % pieces].map((v, k) => v - points[(j + pieces - 1) % pieces][k]));
    return { at: p, out: unit(cross(up, along).map(v => -v)), up, lean: out[j][2] };
  });
}

/**
 * Lays a strap round someone, over all they wear so far, and has what is worn after it lie over it.
 * @param {object} body - The builder of their figure.
 * @param {object} wearer - garment-sew.js's.
 * @param {object} strap - `at` and `tilt` (lineRound), `wide` and `thick` (metres), how far it `stands` off
 *   what it goes round (none), in how many `turns` it is wound (1: a strap; more: cloth, each turn a little askew and over the last), what it lies `upon` (lineRound), `colour`, `tag`, `bones` (default the trunk's).
 * @param {boolean} far
 * @returns {object[]} Its line, from the front round by the side x > 0.
 */
function layStrap(body, wearer, strap, far) {
  const line = lineRound(wearer, strap, piecesRound(far));
  if (!line.length) return line;
  turnOut(line);
  for (const [turn, its] of turnsOf(line, strap)) addStrap(body, turn, its);
  liftOff(wearer, strap, strap.thick);
  return line;
}

/**
 * Writes a strap along a closed line, with the thickness and the edges of hide.
 *
 * @param {object} body The builder.
 * @param {object[]} line Its points from the front round by the side x > 0, each `at`, the way `out`, the way `up` along its breadth, and its `lean`
 *   (lineRound). The ways out are turned here if they face in.
 * @param {object} strap `wide` and `thick` (metres), `stands`, `colour`, `tag` and `bones`, as `layStrap` takes them.
 */
function addStrap(body, line, strap) {
  const { wide, thick, stands = 0, colour, tag, bones = [ROOT, 1] } = strap,
    first = body.count / 3,
    corners = [];
  turnOut(line);
  body.tv = tag;
  line.forEach(({ at, out: way, up, lean }, j) => {
    PROFILE.forEach(([across, off], n) => {
      const p = at.map((v, k) => v + up[k] * across * wide * 0.5 + way[k] * (stands + off * thick + across * lean)),
        edge = Math.abs(across) > 0.9,
        normal = unit(way.map((v, k) => v * (edge ? 0.5 : 1) + up[k] * (edge ? Math.sign(across) : 0))),
        worn = (n === 1 || n === 4 ? 1.35 : n === 0 || n === 5 ? 0.45 : 1) * (0.94 + 0.12 * Math.sin(j * 2.3) * Math.sin(j * 0.7));
      body.raw(...p, ...normal, ...colour.map(c => Math.min(1, c * worn)), bones[0], bones[2] ?? bones[0], bones.length > 2 ? bones[1] : 1);
    });
    const next = ((j + 1) % line.length) * PROFILE.length,
      here = j * PROFILE.length;
    for (let n = 0; n + 1 < PROFILE.length; n++) corners.push(here + n, next + n, here + n + 1, here + n + 1, next + n, next + n + 1);
  });
  body.triangles(first, corners);
  body.tv = 0;
}
// Turns the ways out of a line that faces in.
function turnOut(line) {
  if (line[0].out[2] < 0) for (const point of line) point.out = point.out.map(v => -v);
}

// The turns of a cloth wound round somebody, each a strap of its own along the same line: they lie side by side over its breadth, wander up and down as cloth
// does that is wound by hand, and overlap.
function turnsOf(line, strap) {
  const { turns = 1, wide, thick } = strap;
  if (turns === 1) return [[line, strap]];
  const each = wide / turns;
  return Array.from({ length: turns }, (_, turn) => {
    const wound = line.map(point => {
      const round = Math.atan2(point.at[0], point.at[2]),
        askew = (Math.sin(round + turn * 2.4) * 0.3 + Math.sin(round * 2 + turn * 1.3) * 0.14) * each,
        up = (turn - (turns - 1) / 2) * each * 0.86 + askew,
        out = point.lean * (up / (wide / 2));
      return { ...point, at: point.at.map((v, k) => v + point.up[k] * up + point.out[k] * out), lean: point.lean / turns };
    });
    return [wound, { ...strap, wide: each * 1.3, thick: thick * (0.75 + 0.25 * Math.sin(turn * 2.1 + 1)) }];
  });
}

// What a strap lies on is held off by its thickness more for whatever is put on over it.
function liftOff({ at, normal, body }, { at: through, tilt, wide }, thick) {
  const up = unit(tilt);
  for (let i = 0; i < body.off.length; i++) {
    const away = Math.abs(
      dot(
        [0, 1, 2].map(k => at[i * 3 + k] + normal[i * 3 + k] * body.off[i] - through[k]),
        up,
      ),
    );
    body.off[i] += thick * clamp(lerp(1.5, 0, (away - wide / 2) / 0.03), 0, 1);
  }
}

/**
 * A strap's line round something oval that stands upright.
 *
 * @param {number} wide How broad that is, metres.
 * @param {number} deep And how deep.
 * @param {boolean} far In few pieces.
 * @returns {object[]} As `addStrap` takes it, its middle at the origin.
 */
function ovalLine(wide, deep, far) {
  const pieces = piecesRound(far);
  return Array.from({ length: pieces }, (_, j) => {
    const turn = (j / pieces) * 2 * Math.PI,
      [across, before] = [(Math.sin(turn) * wide) / 2, (Math.cos(turn) * deep) / 2];
    return { at: [across, 0, before], out: unit([across / wide ** 2, 0, before / deep ** 2]), up: [0, 1, 0], lean: 0 };
  });
}

export { addStrap, layStrap, lineRound, ovalLine, piecesRound };
