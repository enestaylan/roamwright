/**
 * Floating ice: the floes of a river or a bay that has frozen and broken up. Each floe is a flat slab of ragged outline whose
 * top stands a hand over the water, its rim worn round and grey where floes have ground against one another, its sides
 * blue-grey and wet down to the water and on under it, so no gap shows at the waterline. {@link planIceFloes} scatters them
 * over the water a world names (along a river, over a bay), never one on another; {@link buildIceFloes} adds them to a
 * geometry builder as flat-shaded triangles with their colours, ready to merge into one mesh. Worker-safe; deterministic for a
 * seed.
 * @module
 */

import { mulberry32 } from '../math/random.js';
import { lerp, TAU } from '../math/scalar.js';
import { C as defaultColor } from './primitives.js';

/** Defaults of the floes: metres, counts, shares and sRGB hex colours. */
export const ICE_FLOE_DEFAULTS = Object.freeze({
  /** The least and most corners of a floe's outline. */
  sides: Object.freeze([5, 9]),
  /** How far each corner stands in or out of the floe's circle, as a share of its radius. */
  ragged: 0.3,
  /** Metres the floe's top stands over the water, and how far it runs on under it. */
  freeboard: 0.16,
  draft: 0.6,
  /** Metres the sides are drawn in at their foot under the water, at the most. */
  undercut: 0.2,
  /** The worn rim: its width as a share of the radius, and metres it falls from the top to its edge. */
  rim: 0.16,
  rimFall: 0.08,
  /** Metres the top's middle stands over its rim at the most: snow drifted on it. */
  crown: 0.06,
  /** The top's tones (snow and white ice), the rim's and the sides'. */
  tops: Object.freeze([0xe6ebee, 0xdce3e7, 0xeef1f2, 0xd2dce1, 0xc9d4da]),
  rimTone: 0xa9b8c0,
  sideTone: 0x6f8894,
  /** How far a floe's colour wanders from its tone. */
  jitter: 0.05,
});

/**
 * @typedef {object} IceFloe
 * @property {number} x - World X of its middle.
 * @property {number} z - World Z of its middle.
 * @property {number} r - Its radius in metres.
 * @property {number} yaw - Radians it is turned about its middle.
 * @property {number} seed - Its own seed, from which its outline is grown.
 */

/**
 * Scatters floes over a world's water, never one overlapping another.
 * @param {object} options
 * @param {number} options.count - How many floes to place at the most.
 * @param {(random: () => number) => [number, number, number?] | null} options.place - A place for a floe: [x, z] and, where the
 *   water there is narrow, the most radius a floe may have there (half a river's width less a margin); null where the place
 *   tried is not water the floes lie on.
 * @param {[number, number]} [options.size] - The least and most radius of a floe in metres; the small far outnumber the large.
 * @param {number} [options.gap] - Metres of open water kept between two floes at the least.
 * @param {number} [options.tries] - Places tried for each floe before it is given up.
 * @param {() => number} [options.random] - A seeded random stream.
 * @param {IceFloe[]} [options.among] - Floes already planned (an earlier slice of the same water, planned a frame before):
 *   the new keep clear of them too, and are given back without them.
 * @returns {IceFloe[]}
 */
export function planIceFloes({ count, place, size = [1.2, 5], gap = 0.4, tries = 8, random = mulberry32(1), among = [] }) {
  const floes = [],
    cell = size[1] * 2 + gap, // a floe and any that could touch it lie in its own cell or the eight round it
    grid = new Map(),
    key = (i, j) => i * 73856093 + j * 19349663;
  for (const f of among) {
    const k = key(Math.floor(f.x / cell), Math.floor(f.z / cell));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(f);
  }
  for (let n = 0; n < count; n++)
    for (let t = 0; t < tries; t++) {
      const at = place(random);
      if (!at) continue;
      const [x, z, most = Infinity] = at,
        r = Math.min(lerp(size[0], size[1], random() ** 2.2), most); // many small, a few large
      if (r < size[0] * 0.6) continue;
      const i = Math.floor(x / cell),
        j = Math.floor(z / cell);
      let clear = true;
      for (let a = -1; a <= 1 && clear; a++)
        for (let b = -1; b <= 1 && clear; b++)
          for (const f of grid.get(key(i + a, j + b)) ?? []) if (Math.hypot(f.x - x, f.z - z) < f.r + r + gap) clear = false;
      if (!clear) continue;
      const floe = { x, z, r, yaw: random() * TAU, seed: Math.floor(random() * 1e9) };
      floes.push(floe);
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(floe);
      break;
    }
  return floes;
}

/**
 * Adds floes to a geometry builder, in the builder's space: each a ragged slab on the water's level there.
 * @param {{ raw: (x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number) => void }} builder -
 *   A geometry builder (GeometryBuilder) taking flat triangles a vertex at a time.
 * @param {IceFloe[]} floes - The floes, from {@link planIceFloes}.
 * @param {object} [options]
 * @param {number | ((x: number, z: number) => number)} [options.level] - The water's level, or its level at a place (a river's).
 * @param {Partial<typeof ICE_FLOE_DEFAULTS>} [options.look] - Changes to {@link ICE_FLOE_DEFAULTS}.
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} [options.color] - sRGB hex to linear colour.
 * @returns {number} How many triangles were added.
 */
export function buildIceFloes(builder, floes, { level = 0, look = {}, color = defaultColor } = {}) {
  const o = { ...ICE_FLOE_DEFAULTS, ...look },
    levelAt = typeof level === 'function' ? level : () => level;
  let triangles = 0;
  const tri = (a, b, c, tone) => {
    // the face's normal, turned up or out, from its corners in turn
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    for (const p of [a, b, c]) builder.raw(p[0], p[1], p[2], nx, ny, nz, tone[0], tone[1], tone[2]);
    triangles++;
  };
  for (const f of floes) {
    const random = mulberry32(f.seed),
      sides = o.sides[0] + Math.floor(random() * (o.sides[1] - o.sides[0] + 1)),
      water = levelAt(f.x, f.z),
      top = water + o.freeboard,
      foot = water - o.draft,
      tone = color(o.tops[Math.floor(random() * o.tops.length)], o.jitter, random),
      rimTone = color(o.rimTone, o.jitter, random),
      sideTone = color(o.sideTone, o.jitter, random),
      middle = [f.x, top + o.crown * random(), f.z],
      outer = [],
      inner = [],
      under = [];
    // its outline: corners round its middle, each pushed in or out, the floe turned by its yaw
    for (let k = 0; k < sides; k++) {
      const a = f.yaw + ((k + (random() - 0.5) * 0.6) / sides) * TAU,
        reach = f.r * (1 - o.ragged / 2 + o.ragged * random()),
        cx = Math.cos(a),
        sz = Math.sin(a);
      outer.push([f.x + cx * reach, top - o.rimFall, f.z + sz * reach]);
      inner.push([f.x + cx * reach * (1 - o.rim), top, f.z + sz * reach * (1 - o.rim)]);
      const below = reach - Math.min(o.undercut, reach * 0.08); // the side drawn in a little under the water, as ice wears
      under.push([f.x + cx * below, foot, f.z + sz * below]);
    }
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      // the top, a fan about its middle; the worn rim, a ring round it; the sides, down under the water
      tri(middle, inner[n], inner[k], tone);
      tri(inner[k], inner[n], outer[n], rimTone);
      tri(inner[k], outer[n], outer[k], rimTone);
      tri(outer[k], outer[n], under[n], sideTone);
      tri(outer[k], under[n], under[k], sideTone);
    }
  }
  return triangles;
}
