/**
 * One stone, by what made it: parted along joints, broken by a fall, rounded by a river, by wind or by its own decay. Each is a
 * convex body cut by planes: a skin of small faces that touch a rounded block all round, and a few large ones where it broke. Its
 * light follows the faces' sizes, so that a break stays flat and what is worn is round, and its sharp edges are chipped where they
 * were struck. Pure arithmetic, worker-safe.
 *
 * ```js
 * const { position, normal, color } = stoneBody(mulberry32(5), STONE_KINDS.broken);
 * ```
 *
 * @level matter
 * @need a stone broken from a cliff, rolled by a river or lying in a field
 * @module
 */

import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { bodyReach, boxBody, cornerKey, cutBody, faceArea } from '../meshes/convex-cut.js';
import { chipEdges, cutAlong, stepBody } from './stone-edges.js';
import { unit } from '../../math/numbers/vectors.js';

/**
 * What made a stone, as the numbers of {@link stoneBody}:
 *
 * - `broken`: fallen from a face, its corners chipped and its breaks fresh.
 * - `block`: parted along square joints.
 * - `slab`: split along its beds.
 * - `field`: long in the weather, half rounded, with a flat or two left.
 * - `boulder`: rounded by ice or its own decay, as granite's cores are.
 * - `river`: rolled round and smooth.
 * - `wind`: rounded, with the faces blown sand has planed on it.
 */
export const STONE_KINDS = Object.freeze({
  broken: Object.freeze({
    square: 3.2,
    long: 1,
    high: 0.68,
    deep: 0.8,
    skin: 8,
    breaks: 6,
    chips: 5,
    stepped: 0.7,
    depth: 0.24,
    wear: 0.22,
  }),
  block: Object.freeze({
    square: 7,
    long: 1,
    high: 0.62,
    deep: 0.74,
    skin: 10,
    breaks: 3,
    chips: 7,
    stepped: 0.7,
    depth: 0.14,
    wear: 0.24,
  }),
  slab: Object.freeze({
    square: 6,
    long: 1.08,
    high: 0.34,
    deep: 0.78,
    skin: 9,
    breaks: 4,
    chips: 5,
    stepped: 0.7,
    depth: 0.2,
    wear: 0.22,
  }),
  field: Object.freeze({
    square: 2.7,
    long: 1,
    high: 0.7,
    deep: 0.82,
    skin: 17,
    breaks: 3,
    chips: 3,
    stepped: 0.35,
    depth: 0.2,
    wear: 0.6,
  }),
  boulder: Object.freeze({
    square: 2.6,
    long: 1,
    high: 0.78,
    deep: 0.88,
    skin: 44,
    breaks: 2,
    chips: 2,
    stepped: 0,
    depth: 0.12,
    wear: 0.9,
  }),
  river: Object.freeze({ square: 2.1, long: 1, high: 0.62, deep: 0.78, skin: 34, breaks: 0, chips: 0, stepped: 0, depth: 0, wear: 1 }),
  wind: Object.freeze({ square: 2.4, long: 1, high: 0.66, deep: 0.74, skin: 30, breaks: 3, chips: 2, stepped: 0, depth: 0.17, wear: 0.75 }),
});

const GOLDEN_TURN = TAU * (2 - (1 + Math.sqrt(5)) / 2); // how far each point of an even spread over a sphere is turned from the last
// How light a break is, and the skin the weather has darkened: over a whole stone they come to about 1, so that it keeps its tint.
const FRESH = 1.18;
const WEATHERED = 1.08;
const FOOT_SHADE = 0.74; // at the foot, where soil and damp stain it and the light hardly comes
const FOOT_SOIL = [1, 0.94, 0.85]; // and the soil it lies in, washed up against it and dried on: browner than the stone
const CHIPPED = 1.24; // a chip is small and catches the light along an edge
const SIDES_APART = 0.1; // how much lighter the side that was bared last is than the one long in the weather
const LEAST_EDGE = 1e-7;

// How far a rounded block of half sizes `half` reaches along a unit direction: `square` is 2 for an ellipsoid, more for a box.
function roundedReach(n, half, square) {
  const power = square / (square - 1);
  let sum = 0;
  for (let k = 0; k < 3; k++) sum += Math.abs(n[k] * half[k]) ** power;
  return sum ** (1 / power);
}

/**
 * The triangles of a cut body, its light bent at the edges the weather has rounded.
 *
 * @param {Array<Array<number[]>>} faces - The body ({@link cutBody}), closed.
 * @param {object} [options]
 * @param {number | ((normal: number[]) => number)} [options.wear=0.3] - How far an edge's light runs over a face, 0 for a fresh edge
 *   to 1 for a round one, or that for each face by the way it looks. It is weighed by the faces that meet there: a large flat stays flat.
 * @param {(ring: Array<number[]>, normal: number[], corner: number[]) => number | number[]} [options.shade] - How light a corner of a
 *   face is, 0 to 1, or its red, green and blue.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array }} Three corners to a triangle.
 */
export function bodyTriangles(faces, { wear = 0.3, shade = () => 1 } = {}) {
  const meeting = new Map(), // the faces' areas summed at each corner
    areas = faces.map(faceArea);
  faces.forEach((ring, f) => {
    for (const p of ring) {
      const key = cornerKey(p),
        sum = meeting.get(key);
      if (sum) for (let k = 0; k < 3; k++) sum[k] += areas[f][k];
      else meeting.set(key, [...areas[f]]);
    }
  });
  const position = [],
    normal = [],
    color = [];
  faces.forEach((ring, f) => {
    if (Math.hypot(...areas[f]) < LEAST_EDGE) return;
    const own = unit(areas[f]),
      worn = typeof wear === 'number' ? wear : wear(own),
      corners = ring.map(p => {
        const round = unit(meeting.get(cornerKey(p))),
          lit = shade(ring, own, p);
        return { p, n: unit([0, 1, 2].map(k => lerp(own[k], round[k], worn))), lit };
      });
    for (let i = 1; i + 1 < corners.length; i++)
      for (const { p, n, lit } of [corners[0], corners[i], corners[i + 1]]) {
        position.push(p[0], p[1], p[2]);
        normal.push(n[0], n[1], n[2]);
        if (lit.length) color.push(lit[0], lit[1], lit[2]);
        else color.push(lit, lit, lit);
      }
  });
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), color: Float32Array.from(color) };
}

/**
 * One stone about its middle, lying as it would come to rest: its long side level and a flat of its own under it.
 *
 * @param {() => number} random - Deterministic random numbers in [0, 1). The breaks are drawn before the skin, so the same stone with
 *   a finer or coarser skin keeps its shape.
 * @param {Partial<typeof STONE_KINDS.broken> & { foot?: number, uneven?: number, soil?: number }} [form] - What made it ({@link STONE_KINDS}, `field`
 *   where a number is left out): `long`, `high` and `deep` its sizes; `square` from 2, an ellipsoid, to 8, a block; `skin` how many
 *   small faces go round it; `breaks` how many large ones, taking up to `depth` of it; `chips` how many pieces its edges have lost; `stepped` how
 *   likely a part of it has broken away along a joint; `wear` how round its edges are lit; `uneven`
 *   how far its skin wanders, a share of its size (0.05); `foot` the height of its underside, below nought (`-0.43 * high`);
 *   `soil` how far the ground it has long lain in has browned its foot, 0 to 1 (0).
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array }} Three corners to a triangle.
 */
export function stoneBody(random, form = {}) {
  const { square, long, high, deep, skin, breaks, chips, stepped, depth, wear } = { ...STONE_KINDS.field, ...form },
    { uneven = 0.05, foot = -0.43 * high, soil = 0 } = form,
    half = [long / 2, high / 2, deep / 2],
    fresh = [];
  let body = boxBody(half[0], Math.max(foot, -half[1]), half[1], half[2]);
  const turn = random() * TAU;
  for (let i = 0; i < breaks; i++) {
    // round the stone by turns, mostly at its upper part: it lies on the face it is broadest on
    const a = turn + ((i + 0.7 * random()) / breaks) * TAU,
      n = unit([Math.cos(a) / half[0], lerp(-0.2, 1.15, random()) / half[1], Math.sin(a) / half[2]]),
      off = roundedReach(n, half, square) * (1 - depth * lerp(0.35, 1.25, random()));
    if (bodyReach(body, n) <= off) continue;
    body = cutBody(body, n, off);
    fresh.push(n);
  }
  for (let i = 0; i < skin; i++) {
    // evenly over a sphere, then to where the block is roundest
    const up = 1 - (2 * (i + 0.5)) / skin + (random() - 0.5) * (1.2 / skin),
      level = Math.sqrt(Math.max(0, 1 - up * up)),
      a = i * GOLDEN_TURN + (random() - 0.5) * 0.5,
      n = unit([(Math.cos(a) * level) / half[0], up / half[1], (Math.sin(a) * level) / half[2]]),
      off = roundedReach(n, half, square) * (1 - uneven * random());
    if (bodyReach(body, n) > off) body = cutBody(body, n, off);
  }
  const parted = random() < stepped ? stepBody(body, random) : { bodies: [body], joint: [], bed: [] },
    size = Math.min(long, high, deep),
    parts = parted.bodies.map((part, i) => chipEdges(part, random, { count: i ? chips >> 1 : chips, size, spared: parted.joint })),
    chipped = parts.flatMap(part => part.normals),
    turned = random() * TAU, // which way its fresher side looks
    fresher = [Math.cos(turned), Math.sin(turned)];
  fresh.push(...parted.joint, ...parted.bed);
  let low = Infinity,
    top = -Infinity;
  for (const part of parts)
    for (const ring of part.body)
      for (const p of ring) {
        low = Math.min(low, p[1]);
        top = Math.max(top, p[1]);
      }
  const skinWear = 1 - (1 - wear) ** 2,
    struck = n => cutAlong(n, chipped) || cutAlong(n, fresh);
  const shaded = {
    // the skin's small faces only stand for a round one: on a worn stone their edges are not to be seen, and a break keeps its own
    wear: n => (struck(n) ? wear : skinWear),
    shade: (_ring, n, p) => {
      const skinShade = cutAlong(n, chipped) ? CHIPPED : cutAlong(n, fresh) ? FRESH : WEATHERED,
        above = sstep(0, 0.45, (p[1] - low) / (top - low)),
        lit = skinShade * (1 + SIDES_APART * (n[0] * fresher[0] + n[2] * fresher[1])) * lerp(FOOT_SHADE, 1, above);
      return soil ? FOOT_SOIL.map(stain => lit * lerp(stain, 1, 1 - soil * (1 - above))) : lit;
    },
  };
  return joined(parts.map(part => bodyTriangles(part.body, shaded)));
}

// The triangles of several bodies as one stone's.
function joined(bodies) {
  if (bodies.length === 1) return bodies[0];
  const all = key => {
    const out = new Float32Array(bodies.reduce((sum, body) => sum + body[key].length, 0));
    let at = 0;
    for (const body of bodies) {
      out.set(body[key], at);
      at += body[key].length;
    }
    return out;
  };
  return { position: all('position'), normal: all('normal'), color: all('color') };
}
