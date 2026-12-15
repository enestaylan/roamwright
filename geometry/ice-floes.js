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
import { clamp, lerp, sstep, TAU } from '../math/scalar.js';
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

/** Defaults for a timed freezing still-water sheet ({@link planFreezingWater}, {@link buildFreezingSheet}). */
export const FREEZE_SHEET_DEFAULTS = Object.freeze({
  sectors: 24,
  floeCount: 28,
  sheetThickness: 0.14,
  sheetTone: 0xd8e4ea,
  rimTone: 0xe6eff3,
  leadTone: 0x89a9b8,
  sideTone: 0x678391,
  jitter: 0.04,
});

/**
 * Evaluates a smooth timed freeze share in `[0, 1]` from elapsed seconds `elapsed`.
 * @param {number} elapsed - Elapsed time in seconds.
 * @param {object} [options]
 * @param {number} [options.start=0] - Time in seconds when freezing begins.
 * @param {number} [options.duration=18] - Seconds from open water (`0`) to fully sealed ice (`1`).
 * @param {boolean} [options.ease=true] - Apply smoothstep easing to the freeze ramp.
 * @returns {number} Freeze share in `[0, 1]`.
 */
export function freezeShareAt(elapsed, { start = 0, duration = 18, ease = true } = {}) {
  const linear = duration <= 0 ? (elapsed >= start ? 1 : 0) : clamp((elapsed - start) / duration, 0, 1);
  return ease ? sstep(0, 1, linear) : linear;
}

/**
 * Plans a deterministic freezing still-water basin (shore-fast perimeter contour and interior floes
 * with staggered birth thresholds) so {@link buildFreezingSheet} grows smoothly from `freeze = 0`
 * (open water) through rim ice and coalescing floes to `freeze = 1` (a sealed ice sheet).
 *
 * @param {object} [options]
 * @param {[number, number]} [options.center=[0, 0]] - Basin centre `[x, z]` in metres.
 * @param {number} [options.radius=18] - Basin radius along X in metres.
 * @param {number} [options.radiusZ] - Optional basin radius along Z in metres (defaults to `radius`).
 * @param {number} [options.sectors=FREEZE_SHEET_DEFAULTS.sectors] - Radial contour resolution.
 * @param {number} [options.floeCount=FREEZE_SHEET_DEFAULTS.floeCount] - Number of interior floes that nucleate and expand.
 * @param {number} [options.seed=41] - Seed for shoreline irregularity and floe placement.
 * @returns {{ center: [number, number], radiusX: number, radiusZ: number, outline: Array<[number, number]>, floes: Array<IceFloe & { birth: number }> }}
 */
export function planFreezingWater({
  center = [0, 0],
  radius = 18,
  radiusZ = radius,
  sectors = FREEZE_SHEET_DEFAULTS.sectors,
  floeCount = FREEZE_SHEET_DEFAULTS.floeCount,
  seed = 41,
} = {}) {
  const rng = mulberry32(seed),
    [cx, cz] = center,
    n = Math.max(8, sectors),
    outline = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      wobble = 0.88 + 0.2 * (0.5 + 0.5 * Math.sin(a * 3 + seed) * 0.6 + rng() * 0.4);
    outline.push([cx + Math.cos(a) * radius * wobble, cz + Math.sin(a) * radiusZ * wobble]);
  }
  const placed = planIceFloes({
    count: floeCount,
    size: [Math.max(0.8, Math.min(radius, radiusZ) * 0.08), Math.max(2.2, Math.min(radius, radiusZ) * 0.24)],
    gap: 0.35,
    random: rng,
    place: r => {
      const ang = r() * TAU,
        rad = Math.sqrt(r()) * 0.78;
      return [cx + Math.cos(ang) * radius * rad, cz + Math.sin(ang) * radiusZ * rad];
    },
  });
  // Floes nearer the shore nucleate earlier than floes in the middle of the lake
  const floes = placed.map(f => {
    const radialShare = clamp(Math.hypot((f.x - cx) / radius, (f.z - cz) / radiusZ), 0, 1);
    return { ...f, birth: clamp((1 - radialShare) * 0.52 + rng() * 0.14, 0.04, 0.68) };
  });
  return { center: [cx, cz], radiusX: radius, radiusZ, outline, floes };
}

/**
 * Emits freezing still-water ice geometry for a given `freeze` share in `[0, 1]` into `builder`:
 * - `0`: emits 0 triangles (open water),
 * - `(0, 1)`: grows a jagged shore-fast rim ice shelf inward from the basin edge and nucleates/expands
 *   interior floes (via {@link buildIceFloes}) until they bridge across the water,
 * - `1`: seals the entire basin with a continuous faceted, snow-dusted ice sheet.
 *
 * @param {object} builder - Geometry builder (`GB` or any `{ raw }` sink).
 * @param {ReturnType<typeof planFreezingWater>} plan - Basin plan from {@link planFreezingWater}.
 * @param {number} freeze - Freeze progress in `[0, 1]` (see {@link freezeShareAt}).
 * @param {object} [options]
 * @param {number | ((x: number, z: number) => number)} [options.level=0] - Still-water surface height in metres.
 * @param {Partial<typeof FREEZE_SHEET_DEFAULTS>} [options.look] - Overrides to {@link FREEZE_SHEET_DEFAULTS}.
 * @param {(hex: number, jitter?: number, random?: () => number) => number[]} [options.color] - sRGB hex to linear colour.
 * @returns {{ triangles: number, activeFloes: number, sealed: boolean }}
 */
export function buildFreezingSheet(builder, plan, freeze, { level = 0, look = {}, color = defaultColor } = {}) {
  const share = clamp(freeze, 0, 1);
  if (share <= 1e-4) return { triangles: 0, activeFloes: 0, sealed: false };

  const o = { ...FREEZE_SHEET_DEFAULTS, ...look },
    levelAt = typeof level === 'function' ? level : () => level,
    [cx, cz] = plan.center,
    outline = plan.outline,
    n = outline.length,
    sheetTone = color(o.sheetTone),
    rimTone = color(o.rimTone),
    sideTone = color(o.sideTone),
    sealed = share >= 0.999;

  let triangles = 0;
  const emitTri = (a, b, c, tone) => {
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

  // Shore-fast rim shelf creeps inward as `share` rises, meeting at the basin centre when `sealed`
  const innerFrac = sealed ? 0 : clamp(1 - Math.pow(share, 1.15) * 0.92, 0.06, 0.96),
    topLift = o.sheetThickness * (0.45 + 0.55 * share),
    botDrop = 0.28,
    centerY = levelAt(cx, cz) + topLift;

  for (let i = 0; i < n; i++) {
    const p0 = outline[i],
      p1 = outline[(i + 1) % n],
      y0 = levelAt(p0[0], p0[1]),
      y1 = levelAt(p1[0], p1[1]),
      outer0 = [p0[0], y0 + topLift * 0.9, p0[1]],
      outer1 = [p1[0], y1 + topLift * 0.9, p1[1]];

    if (sealed) {
      const mid0 = [lerp(cx, p0[0], 0.52), lerp(centerY, y0 + topLift, 0.52) + 0.02 * ((i % 2) - 0.5), lerp(cz, p0[1], 0.52)],
        mid1 = [lerp(cx, p1[0], 0.52), lerp(centerY, y1 + topLift, 0.52) + 0.02 * (((i + 1) % 2) - 0.5), lerp(cz, p1[1], 0.52)],
        hub = [cx, centerY + 0.03, cz];
      // Outline runs clockwise in XZ from +Y, so (hub, mid1, mid0) and (mid0, outer1, mid1) face upward (+Y)
      emitTri(hub, mid1, mid0, sheetTone);
      emitTri(mid0, mid1, outer1, rimTone);
      emitTri(mid0, outer1, outer0, rimTone);
    } else {
      // Organic jagged shore-fast rim edge (same frosted tone on both quad triangles so no radial striping appears)
      const jag0 = clamp(innerFrac * (0.88 + 0.22 * Math.sin(i * 2.1 + 0.5) * Math.cos(i * 1.3)), 0.05, 0.97),
        jag1 = clamp(innerFrac * (0.88 + 0.22 * Math.sin(((i + 1) % n) * 2.1 + 0.5) * Math.cos(((i + 1) % n) * 1.3)), 0.05, 0.97),
        in0 = [lerp(cx, p0[0], jag0), y0 + topLift * 0.62, lerp(cz, p0[1], jag0)],
        in1 = [lerp(cx, p1[0], jag1), y1 + topLift * 0.62, lerp(cz, p1[1], jag1)],
        bot0 = [in0[0], y0 - botDrop, in0[2]],
        bot1 = [in1[0], y1 - botDrop, in1[2]],
        collarTone = i % 2 === 0 ? rimTone : sheetTone;
      // Frosted shore collar and thin leading freeze lip facing upward (+Y) and inward toward open water
      emitTri(outer0, in1, outer1, collarTone);
      emitTri(outer0, in0, in1, collarTone);
      emitTri(in0, bot1, in1, sideTone);
      emitTri(in0, bot0, bot1, sideTone);
    }
  }

  // Nucleate and expand interior ice floes until the sheet seals over them
  const active = [];
  if (!sealed) {
    for (const f of plan.floes) {
      if (share <= f.birth) continue;
      const growth = sstep(f.birth, Math.min(1, f.birth + 0.48), share);
      const r = f.r * (0.35 + 0.9 * growth);
      active.push({ x: f.x, z: f.z, r, yaw: f.yaw, seed: f.seed });
    }
    if (active.length) {
      triangles += buildIceFloes(builder, active, { level, color });
    }
  }

  return { triangles, activeFloes: active.length, sealed };
}
