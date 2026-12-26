/**
 * The wood of a grown tree: each limb one skin from its foot to its tip, so no joint shows, swollen where it leaves its parent, the
 * bole flared into roots that run out and down under the ground. Each vertex tells the shader where on the bark it lies (`aBark`,
 * rendering/materials/bark-color.js). Worker-safe: plain arithmetic.
 *
 * @level part
 * @module
 */

import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { BARK_METRES, BARKS } from './bark-atlas.js';
import { LEAF_TWIG } from './leaf-cards.js';

const TWIG = 0.014, // metres of radius under which wood casts no shadow of its own
  _tint = [0, 0, 0];

/**
 * A vertex's bark and moss in one number (the third of `aBark`), as the shader reads it: 0 is none, a whole number and more a
 * bark, the rest how mossy its wet side is. It stays clear of the whole numbers, so blending along a limb never turns one bark into
 * another.
 * @param {number} bark - The bark (`BARKS`).
 * @param {number} [moss=0] - 0 to 1.
 */
const barkCode = (bark, moss = 0) => bark + 1.05 + clamp(moss, 0, 1) * 0.9;

/**
 * Skins one limb into a plant's parts.
 * @param {{p: number[], n: number[], c: number[], l: number[], b?: number[]}} parts - The plant's parts (`shapeParts`).
 * @param {{path: number[][], radii: number[], from: number}} axis - The limb (`limbsOf`).
 * @param {object} o
 * @param {number} o.sides - Corners to a ring.
 * @param {(x: number, y: number, z: number, out: number[]) => void} o.tint - Its colour where it stands.
 * @param {number} o.bark - Its bark (`BARKS`).
 * @param {number} [o.moss=0] - How mossy its wet side is, 0 to 1.
 * @param {(angle: number, height: number) => number} [o.swell] - What its radius is multiplied by at an angle and height (a bole's
 *   flare).
 * @param {number} [o.start=0] - Where on its bark it begins, 0 to 1, so no two boles show the same marks.
 * @param {boolean} [o.snapped=false] - Broken off: its end is closed over splintered wood, not drawn out to a point.
 */
export function skinLimb(parts, axis, { sides, tint, bark, moss = 0, swell, snapped = false, start = 0 }) {
  const { path, radii, from } = axis,
    last = path.length - 1,
    stout = Math.max(...radii),
    turns = Math.max(1, Math.round((TAU * stout) / BARK_METRES)),
    kind = barkCode(bark, moss),
    leaf = stout < TWIG ? LEAF_TWIG : 0,
    rings = [];
  let side = null,
    run = 0,
    climb = start;
  for (let i = 0; i <= last; i++) {
    const before = path[Math.max(0, i - 1)],
      after = path[Math.min(last, i + 1)],
      along = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]),
      length = i ? Math.hypot(path[i][0] - before[0], path[i][1] - before[1], path[i][2] - before[2]) : 0;
    run += length;
    // the frame is carried along the limb, turned as little as the limb turns, so its skin never twists
    if (!side) side = Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const lean = side[0] * along[0] + side[1] * along[1] + side[2] * along[2];
    side = unit([side[0] - along[0] * lean, side[1] - along[1] * lean, side[2] - along[2] * lean]);
    const across = cross(along, side),
      collar = from ? Math.min(1 + 0.55 * Math.exp(-run / (from * 1.3)), (from * 0.92) / radii[i]) : 1,
      end = i === last && !snapped ? 0.3 : 1,
      radius = radii[i] * Math.max(collar, 0.6) * end;
    // bark keeps its shape as the limb thins: it is finer on thin wood, though not by as much
    climb += (length * turns) / (TAU * Math.sqrt(radii[i] * stout));
    const ring = [];
    for (let k = 0; k <= sides; k++) {
      const angle = (TAU * (k % sides)) / sides, // the last corner closes on the first exactly
        c = Math.cos(angle),
        s = Math.sin(angle),
        out = [side[0] * c + across[0] * s, side[1] * c + across[1] * s, side[2] * c + across[2] * s],
        r = radius * (swell ? swell(angle, path[i][1]) : 1);
      ring.push({ p: path[i].map((v, a) => v + out[a] * r), n: out, u: (k / sides) * turns, v: climb });
    }
    rings.push(ring);
  }
  if (swell) flaredNormals(rings, sides);
  const way = unit([0, 1, 2].map(a => path[last][a] - path[last - 1][a]));
  if (snapped)
    // splinters: wood tears along its grain, so the break stands up here and falls away there
    rings[last].forEach((corner, k) => {
      const torn = radii[last] * tear((k % sides) / sides, start);
      corner.p = corner.p.map((v, a) => v + way[a] * torn);
    });
  const put = ({ p, n, u, v }, shade = 1, skin = kind) => {
    parts.p.push(p[0], p[1], p[2]);
    parts.n.push(n[0], n[1], n[2]);
    tint(p[0], p[1], p[2], _tint);
    parts.c.push(_tint[0] * shade, _tint[1] * shade, _tint[2] * shade);
    parts.l.push(leaf);
    parts.b.push(u, v, skin);
  };
  parts.b ??= [];
  while (parts.b.length < parts.p.length) parts.b.push(0); // what was put before has no bark
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const a = rings[i][k],
        b = rings[i][k + 1],
        c = rings[i + 1][k + 1],
        d = rings[i + 1][k];
      for (const corner of [a, b, c, a, c, d]) put(corner);
    }
  if (!snapped) return;
  const pale = barkCode(BARKS.fibrous), // torn heartwood, paler than its bark, no moss on it yet
    heart = { p: path[last].map((v, a) => v - way[a] * radii[last] * 0.35), n: way, u: 0.5, v: climb };
  for (let k = 0; k < sides; k++) {
    const torn = corner => ({ ...corner, n: way });
    put(torn(rings[last][k]), 1.05, pale);
    put(torn(rings[last][k + 1]), 1.05, pale);
    put(heart, 0.6, pale);
  }
}
// How far the break stands up at a share of the way round, in the limb's radii.
const tear = (around, start) =>
  0.25 +
  0.2 * Math.sin(TAU * (around + start)) +
  0.14 * Math.sin(TAU * (around * 3 + start * 5)) +
  0.16 * Math.sin(TAU * (around * 7 + start * 11));
// The normals of a bole whose rings are not round: square to the ring's own outline and to its flare.
function flaredNormals(rings, sides) {
  rings.forEach((ring, i) => {
    const under = rings[Math.max(0, i - 1)],
      over = rings[Math.min(rings.length - 1, i + 1)];
    const ways = ring.map((_, k) => {
      const at = k % sides,
        next = ring[(at + 1) % sides].p,
        previous = ring[(at + sides - 1) % sides].p,
        round = [0, 1, 2].map(a => next[a] - previous[a]),
        up = [0, 1, 2].map(a => over[at].p[a] - under[at].p[a]);
      return unit(cross(round, up));
    });
    ring.forEach((corner, k) => {
      const out = ways[k];
      corner.n = out[0] * corner.n[0] + out[1] * corner.n[1] + out[2] * corner.n[2] < 0 ? out.map(v => -v) : out;
    });
  });
}

/**
 * How a bole's radius swells to its roots: `roots` buttresses round its foot, dying out a couple of girths up.
 * @param {{girth: number, roots: number, flare: number}} o - The bole's radius, how many roots, and how much wider the foot is.
 * @param {() => number} random - The tree's own stream.
 * @returns {{swell: (angle: number, height: number) => number, ways: number[]}} The swell, and the angle of each root.
 */
export function rootFlare({ girth, roots, flare }, random) {
  const turn = random() * TAU,
    ways = Array.from({ length: roots }, (_, k) => turn + ((k + (random() - 0.5) * 0.55) / roots) * TAU);
  const swell = (angle, height) => {
    let lobe = 0;
    for (const way of ways) lobe = Math.max(lobe, Math.exp((Math.cos(angle - way) - 1) * roots * 1.6));
    const low = Math.max(0, height);
    return 1 + flare * (0.3 * Math.exp(-low / (girth * 2.6)) + lobe * Math.exp(-low / (girth * 1.1)));
  };
  return { swell, ways };
}

/**
 * The roots that run out from a bole's foot over the ground and down into it, as limbs for `skinLimb`.
 *
 * @param {{girth: number, flare: number}} o - The bole's radius and flare.
 * @param {number[]} ways - The angle of each root (`rootFlare`).
 * @param {() => number} random - The tree's own stream.
 * @returns {object[]} The limbs.
 */
export function rootLimbs({ girth, flare }, ways, random) {
  return ways.map(way => {
    const length = Math.min(girth, 0.75) * lerp(2.6, 4.6, random()),
      bend = (random() - 0.5) * 0.9,
      stout = girth * lerp(0.26, 0.4, random()),
      path = [],
      radii = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5,
        angle = way + bend * t * t,
        out = girth * 0.45 + length * t;
      // its back shows over the ground by the bole, and it is wholly under before it ends
      path.push([Math.cos(angle) * out, lerp(stout * (0.5 + flare * 0.5), -stout * 1.6, Math.pow(t, 0.7)), Math.sin(angle) * out]);
      radii.push(stout * lerp(1, 0.35, t));
    }
    return { path, radii, rank: 1, from: 0 };
  });
}

/**
 * The points of a limb worth a ring: all of a stout one's, and of a thin one's only those where it has turned or run on enough.
 *
 * @param {{path: number[][], radii: number[], rank: number, from: number}} axis - The limb.
 * @param {number} coarse - Metres of straight wood a ring may span, more for stouter wood.
 * @returns {object} The limb with fewer points.
 */
export function thinned(axis, coarse) {
  const { path, radii } = axis,
    keep = [0];
  for (let i = 1; i < path.length - 1; i++) {
    const from = path[keep[keep.length - 1]],
      run = Math.hypot(path[i][0] - from[0], path[i][1] - from[1], path[i][2] - from[2]);
    if ((i === 1 && axis.from) || run >= coarse) keep.push(i);
  }
  keep.push(path.length - 1);
  return { ...axis, path: keep.map(i => path[i]), radii: keep.map(i => radii[i]) };
}
