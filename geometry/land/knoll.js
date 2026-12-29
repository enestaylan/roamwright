/**
 * A knoll of weathered rock standing out of a plain, raised over its ground as a mesh of its own: an old reef, a butte worn
 * by wind, a rock islet left high and dry. Round its foot drifted sand banks up out of the ground; its sides rise from the
 * sand undercut at the foot, bulging into knobs and overhangs and pitted with dents, unevenly round it; its brow is rounded
 * and its top rough, the roughness growing towards the rim. {@link knollRings} gives it as rings of points from the outer edge
 * of its sand inwards to its middle, and {@link layKnoll} turns them into smoothly lit, coloured triangles. Pure arithmetic,
 * worker-safe.
 *
 * ```js
 * const { vnoise: noise } = createNoise(3);
 * const rings = knollRings({ x: 0, z: 0, radius: angle => 20 + Math.sin(angle * 3) * 4, level: 9, ground: groundAt, noise });
 * layKnoll(into, rings, (x, y, z, part) => (part === 'sand' ? [0.5, 0.4, 0.26] : [0.3, 0.27, 0.23]));
 * ```
 *
 * @level part
 * @need a hill of bare rock that stands alone out of a plain or a dry sea
 * @module
 */

import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';

/**
 * The knoll's side, from the outer edge of its sand inwards: `[share of the outline's radius, part, height]`. For `sand` the
 * height is metres over the ground (negative under it); for `side` it is the share of the way from the ground at the foot up
 * to the top; for `top` it is unused (the top's level and its roughness).
 */
export const KNOLL_PROFILE = Object.freeze([
  [1.24, 'sand', -0.45],
  [1.14, 'sand', 0.3],
  [1.06, 'sand', 0.85],
  [1.0, 'side', 0.12],
  [0.955, 'side', 0.3],
  [0.97, 'side', 0.45],
  [1.025, 'side', 0.62],
  [1.0, 'side', 0.8],
  [0.97, 'side', 0.93],
  [0.93, 'side', 1],
  [0.86, 'top', 0],
  [0.74, 'top', 0],
  [0.6, 'top', 0],
  [0.45, 'top', 0],
  [0.3, 'top', 0],
  [0.15, 'top', 0],
  [0, 'top', 0],
]);

/**
 * The knoll at each quality tier: points round each ring, and the rings of {@link KNOLL_PROFILE} it keeps (their indices).
 * Below the top tier a knoll seen from a hundred metres and more keeps its outline, its undercut foot and its rough rim with
 * half the points round and the rings that only round off its side and top left out.
 */
export const KNOLL_TIERS = Object.freeze({
  high: Object.freeze({ segments: 96, rings: Object.freeze([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) }),
  medium: Object.freeze({ segments: 48, rings: Object.freeze([0, 1, 2, 3, 4, 6, 7, 9, 10, 12, 14, 16]) }),
  low: Object.freeze({ segments: 32, rings: Object.freeze([0, 2, 3, 4, 6, 9, 10, 13, 16]) }),
});

/** The knoll's shape, in metres unless said. */
export const KNOLL = Object.freeze({
  /** Points round each ring at the top tier ({@link KNOLL_TIERS}). */
  segments: 96,
  /** The most a side's undercut and knobs reach in or out, as a share of the radius, where they are deepest round it. */
  undercut: 1,
  /** Knobs and dents over the side, as a share of the radius. */
  knobs: 0.055,
  /** Dents pitting the side, as a share of the radius, where the pitting noise falls under `KNOLL.pitted`. */
  pits: 0.035,
  pitted: 0.3,
  /** The top's roughness, up and down, within `smoothWithin` of its middle (a share of the radius), and at its rim. */
  roughMiddle: 0.15,
  roughRim: 2.4,
  smoothWithin: 0.6,
  /** A drift's height at the foot is this share of its full height where the sand lies thinnest round it. */
  thinSand: 0.35,
});

/**
 * The rings of a knoll, from the outer edge of its sand inwards to its middle.
 * @param {object} o
 * @param {number} o.x - Its middle.
 * @param {number} o.z
 * @param {(angle: number) => number} o.radius - Its outline's radius at a bearing (radians, from +x towards +z).
 * @param {number} o.level - Its top's height.
 * @param {(x: number, z: number) => number} o.ground - The ground's height at a place.
 * @param {(x: number, z: number, seed: number) => number} o.noise - Smooth noise in 0..1.
 * @param {'high' | 'medium' | 'low'} [o.tier='high'] - Its {@link KNOLL_TIERS} tier: how finely it is laid.
 * @param {number} [o.segments] - Points round each ring, overriding the tier's.
 * @returns {{ points: number[][][], parts: string[], heights: number[], angles: number[] }} `points[ring][segment]` as
 * `[x, y, z]` (each ring closed by its first point again), each ring's part and profile height, and each segment's bearing.
 */
export function knollRings({ x, z, radius, level, ground, noise, tier = 'high', segments }) {
  const kept = KNOLL_TIERS[tier] || KNOLL_TIERS.high,
    profile = kept.rings.map(k => KNOLL_PROFILE[k]),
    angles = [],
    foot = [],
    reach = [];
  segments = segments || kept.segments;
  for (let s = 0; s <= segments; s++) {
    const a = ((s % segments) / segments) * TAU,
      r = radius(a),
      c = Math.cos(a),
      sn = Math.sin(a);
    angles.push(a);
    foot.push(ground(x + c * r, z + sn * r));
    reach.push(r);
  }
  // each ring's noise is drawn by its place in the whole profile, so a tier's rings lie where the top tier's do
  const points = profile.map(([share, part, height], i) => {
    const ring = kept.rings[i];
    return angles.map((a, spoke) => {
      const cos = Math.cos(a),
        sin = Math.sin(a),
        radius = reach[spoke],
        // how deep the undercut and the knobs are round it, and the knobs and dents themselves
        deep = KNOLL.undercut * (0.35 + 0.65 * noise(cos * 1.7 + x * 0.01, sin * 1.7 + z * 0.01, 401)),
        knob = (noise(a * 7 + ring * 0.37, ring * 0.8 + x * 0.01, 403) - 0.5) * 2,
        pit = noise(a * 23 + ring * 1.3, ring * 2.1 + z * 0.01, 405) < KNOLL.pitted ? 1 : 0;
      let along = share,
        y;
      if (part === 'sand') {
        const thick = lerp(KNOLL.thinSand, 1, noise(cos * 2.3 + x * 0.02, sin * 2.3 + z * 0.02, 407));
        along = share + (noise(a * 5, ring + z * 0.01, 409) - 0.5) * 0.05;
        const px = x + cos * radius * along,
          pz = z + sin * radius * along;
        return [px, ground(px, pz) + height * (height > 0 ? thick : 1), pz];
      }
      if (part === 'side') {
        along = 1 + (share - 1) * deep + knob * KNOLL.knobs - pit * KNOLL.pits;
        y = lerp(foot[spoke], level, height);
      } else {
        const rough = lerp(KNOLL.roughMiddle, KNOLL.roughRim, clamp((share - KNOLL.smoothWithin) / (0.93 - KNOLL.smoothWithin), 0, 1)),
          px = x + cos * radius * share,
          pz = z + sin * radius * share;
        y = level + (noise(px * 0.09, pz * 0.09, 411) - 0.42) * 2 * rough;
      }
      return [x + cos * radius * along, y, z + sin * radius * along];
    });
  });
  return {
    points,
    parts: profile.map(p => p[1]),
    heights: profile.map(p => p[2]),
    angles,
  };
}

/**
 * Lays a knoll's rings as triangles, each corner's normal the mean of the faces round it, so its knobs and hollows are lit
 * smoothly.
 * @param {{ raw: Function }} builder - A geometry builder taking one corner at a time: position, normal, linear RGB colour.
 * @param {ReturnType<typeof knollRings>} knoll
 * @param {(x: number, y: number, z: number, part: string, height: number, angle: number) => number[]} tone - A corner's linear RGB colour.
 * @returns {number} The triangles laid.
 */
export function layKnoll(builder, knoll, tone) {
  const { points, parts, heights, angles } = knoll,
    rings = points.length,
    around = points[0].length,
    normals = points.map(ring => ring.map(() => [0, 0, 0])),
    face = (a, b, c) => {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    },
    quads = [];
  for (let i = 0; i + 1 < rings; i++) for (let s = 0; s + 1 < around; s++) quads.push([i, s]);
  // each quad: outer ring i to inner ring i + 1, its two triangles wound to face out and up
  const corners = ([i, s]) => [
    [i, s],
    [i, s + 1],
    [i + 1, s + 1],
    [i + 1, s],
  ];
  const add = (n, list) => {
    for (const [i, s] of list) {
      const target = normals[i][s];
      target[0] += n[0];
      target[1] += n[1];
      target[2] += n[2];
    }
  };
  for (const quad of quads) {
    const [a, b, c, d] = corners(quad),
      pa = points[a[0]][a[1]],
      pb = points[b[0]][b[1]],
      pc = points[c[0]][c[1]],
      pd = points[d[0]][d[1]];
    add(face(pa, pc, pb), [a, b, c]);
    add(face(pa, pd, pc), [a, c, d]);
  }
  // the seam: the closing point of each ring shares its first point's normal
  for (const ring of normals) {
    const first = ring[0],
      last = ring[around - 1];
    for (let k = 0; k < 3; k++) first[k] = last[k] = first[k] + last[k];
  }
  // the middle: one point drawn many times shares one normal
  const middle = normals[rings - 1].reduce((sum, n) => [sum[0] + n[0], sum[1] + n[1], sum[2] + n[2]], [0, 0, 0]);
  for (const n of normals[rings - 1]) n.splice(0, 3, ...middle);
  const corner = ([i, s]) => {
    const p = points[i][s],
      n = normals[i][s],
      len = Math.hypot(n[0], n[1], n[2]) || 1;
    builder.raw(p[0], p[1], p[2], n[0] / len, n[1] / len, n[2] / len, ...tone(p[0], p[1], p[2], parts[i], heights[i], angles[s]));
  };
  let laid = 0;
  for (const quad of quads) {
    const [a, b, c, d] = corners(quad);
    corner(a);
    corner(c);
    corner(b);
    corner(a);
    corner(d);
    corner(c);
    laid += 2;
  }
  return laid;
}
