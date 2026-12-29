/**
 * How a stone comes by its corners: it has parted along a joint and lost what lay on one side of it, and pieces have been struck off
 * its edges, most of them small and a few large, more where an edge is long and sharp. Pure arithmetic, worker-safe.
 *
 * ```js
 * const { body } = chipEdges(boxBody(0.6, 0, 0.5, 0.4), mulberry32(3), { count: 6, size: 0.5 });
 * ```
 *
 * @level matter
 * @need a cut block with its corners struck off, as old stones have
 * @module
 */

import { TAU, lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { bodyReach, cornerKey, cutBody, faceArea } from '../meshes/convex-cut.js';

const BLUNT = 0.12; // one less the cosine between two faces: under it their edge is too blunt to chip
const UNDERSIDE = -0.7; // a face that looks further down than this lies on the ground, and its edges are not struck
const DEPTHS = Object.freeze([0.025, 0.2]); // how much of the stone's least size a chip takes, the many and the few

/**
 * Whether a face lies along one of the planes a body was cut by.
 *
 * @param {number[]} n - The face's unit normal.
 * @param {number[][]} normals - The planes'.
 * @returns {boolean}
 */
export const cutAlong = (n, normals) => normals.some(m => m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.9999);

// The sharp edges of a body, each with the two faces that meet there and how likely it is struck.
function sharpEdges(body, spared) {
  const met = new Map(),
    edges = [];
  for (const ring of body) {
    const n = unit(faceArea(ring));
    for (let i = 0; i < ring.length; i++) {
      const start = ring[i],
        end = ring[(i + 1) % ring.length],
        from = cornerKey(start),
        to = cornerKey(end),
        other = met.get(to + '|' + from);
      if (!other) {
        met.set(from + '|' + to, n);
        continue;
      }
      const sharp = 1 - (n[0] * other[0] + n[1] * other[1] + n[2] * other[2]);
      if (sharp < BLUNT || Math.min(n[1], other[1]) < UNDERSIDE || cutAlong(n, spared) || cutAlong(other, spared)) continue;
      const along = [end[0] - start[0], end[1] - start[1], end[2] - start[2]];
      edges.push({ n, other, along: unit(along), weight: Math.hypot(...along) * sharp });
    }
  }
  return edges;
}

/**
 * A body with pieces struck off its sharp edges, each by a plane that leans to one of the two faces and runs out along the edge.
 *
 * @param {Array<Array<number[]>>} body - The body (`cutBody`), closed.
 * @param {() => number} random - Deterministic random numbers in [0, 1); five are drawn for each piece, whether it was struck or not.
 * @param {object} options
 * @param {number} options.count - How many pieces.
 * @param {number} options.size - The stone's least size, in metres: what the pieces are measured by.
 * @param {number[][]} [options.spared] - The normals of faces whose edges are not struck: where the body leans on another.
 * @returns {{ body: Array<Array<number[]>>, normals: number[][] }} What is left, and the unit normals of the planes that cut it.
 */
export function chipEdges(body, random, { count, size, spared = [] }) {
  const normals = [];
  for (let i = 0; i < count; i++) {
    const [which, toward, tilt, side, deep] = [random(), random(), random(), random(), random()],
      edges = sharpEdges(body, spared);
    if (!edges.length) continue;
    let left = which * edges.reduce((sum, edge) => sum + edge.weight, 0);
    const edge = edges.find(one => (left -= one.weight) <= 0) ?? edges[edges.length - 1],
      share = lerp(0.25, 0.75, toward),
      run = lerp(0.1, 0.7, tilt) * (side < 0.5 ? -1 : 1),
      n = unit([0, 1, 2].map(k => edge.n[k] * share + edge.other[k] * (1 - share) + edge.along[k] * run));
    body = cutBody(body, n, bodyReach(body, n) - size * lerp(...DEPTHS, deep ** 2.4));
    normals.push(n);
  }
  return { body, normals };
}

/**
 * A body parted along an upright joint, what lay high on its smaller side broken away along a bed: the step a convex body cannot
 * have. The two parts are closed bodies that share the joint.
 *
 * @param {Array<Array<number[]>>} body - The body (`cutBody`), closed.
 * @param {() => number} random - Deterministic random numbers in [0, 1); six are drawn.
 * @returns {{ bodies: Array<Array<Array<number[]>>>, joint: number[][], bed: number[][] }} The parts, the higher first, the unit normals
 *   of the joint as each part has it, and the bed's.
 */
export function stepBody(body, random) {
  const [way, lean, where, down, slant, slope] = [random(), random(), random(), random(), random(), random()],
    a = way * TAU,
    joint = unit([Math.cos(a), lerp(-0.25, 0.3, lean), Math.sin(a)]),
    bed = unit([Math.cos(a + slant * TAU) * 0.35 * slope, 1, Math.sin(a + slant * TAU) * 0.35 * slope]),
    away = joint.map(v => -v),
    at = lerp(0.12, 0.62, where) * bodyReach(body, joint),
    high = cutBody(body, joint, at),
    side = cutBody(body, away, -at),
    top = bodyReach(side, bed),
    low = cutBody(side, bed, top - lerp(0.16, 0.62, down) * (top + bodyReach(side, [0, -1, 0])));
  return { bodies: [high, low].filter(part => part.length > 3), joint: [joint, away], bed: [bed] };
}
