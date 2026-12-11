/**
 * An amphitheatre: an elliptical outer wall of arcaded storeys round a cavea of stepped stone seating that falls to a walled
 * arena, with gateways through the wall and the seats on the long and short axes. Every part is a box set on the ellipse, so it
 * goes into any geometry builder with the stone of the town it stands in.
 * @module
 */

import { dim } from '../math/color.js';
import { mulberry32 } from '../math/random.js';
import { TAU } from '../math/scalar.js';
import { GB } from './builder.js';
import { C as defaultColor } from './primitives.js';

/** Default proportions in metres, and the colour of the stone. */
export const AMPHITHEATRE_DEFAULTS = Object.freeze({
  /** Half-axes of the outer wall's ellipse along the building's length and across it. */
  rx: 52,
  rz: 42,
  /** Share of each half-axis the arena takes. */
  arena: 0.42,
  /** Bays round the outer wall (an arch each a storey); a multiple of four puts gateways on the axes. */
  bays: 56,
  /** Storeys of arches in the outer wall, and each storey's height. */
  storeys: 3,
  storey: 6.4,
  /** Height of the attic, the solid band of wall above the top storey. */
  attic: 2.4,
  /** Depth of the wall's arcade, from its face to the corridor's back wall. */
  arcade: 4.5,
  /** Rows of seating, each a step this high above the one below. */
  tiers: 14,
  /** Height of the podium wall round the arena, from which the lowest seats rise. */
  podium: 3.2,
  /** Number of gateways, spaced evenly from the end of the long axis (0, 2 or 4). */
  gates: 4,
  /** Bays each gateway takes. */
  gateBays: 2,
  /** Sandstone, in sRGB, and its jitter. */
  stone: 0xc9b089,
  jitter: 0.06,
  /** Metres the wall's footings reach below the lowest ground under them. */
  sink: 1.2,
});

/**
 * Builds an amphitheatre into a geometry builder.
 *
 * @param {GB} [builder] Geometry builder to fill (defaults to a new `GB`).
 * @param {{ x: number, z: number, y: number, turn?: number }} at The arena's middle, the height of its floor, and the radians the
 *   long axis is turned from +x (toward −z).
 * @param {object} [options] Any of {@link AMPHITHEATRE_DEFAULTS}, and:
 * @param {(x: number, z: number) => number} [options.ground] Ground height, to found the outer wall (flat at `at.y` by default).
 * @param {() => number} [options.random] Seeded draw stream for the stones' shades.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] Linear RGB colour helper.
 * @param {((x: number, z: number, hx: number, hz: number, rot: number) => void) | null} [options.addCollider] Receives each
 *   closed bay of the outer wall as a box (middle, half-length along the wall, half-depth, turn).
 * @returns {{ builder: GB, arena: { rx: number, rz: number }, gates: Array<[number, number]>, top: number }} The builder, the
 *   arena's half-axes, each gateway's outer middle in the world, and the height of the wall's top.
 */
export function buildAmphitheatre(builder = new GB(), at, options = {}) {
  const D = { ...AMPHITHEATRE_DEFAULTS, ...options },
    { rx, rz, bays, storeys, storey, attic, arcade, tiers, podium, gateBays, sink } = D,
    ground = options.ground ?? (() => at.y),
    random = options.random ?? mulberry32(41),
    color = options.color ?? defaultColor,
    addCollider = options.addCollider ?? null,
    turn = at.turn ?? 0,
    c = Math.cos(turn),
    s = Math.sin(turn),
    shade = k => dim(color(D.stone, D.jitter, random), k),
    world = (u, v) => [at.x + u * c + v * s, at.z - u * s + v * c],
    wallTop = at.y + storeys * storey + attic,
    arenaX = rx * D.arena,
    arenaZ = rz * D.arena,
    gates = [],
    gateAt = new Set();
  if (D.gates)
    for (let g = 0; g < D.gates; g++) {
      const middle = Math.round((g * bays) / D.gates);
      for (let k = -Math.floor(gateBays / 2); k < Math.ceil(gateBays / 2); k++) gateAt.add((middle + k + bays) % bays);
      const [gx, gz] = world(rx * Math.cos((middle * TAU) / bays), rz * Math.sin((middle * TAU) / bays));
      gates.push([gx, gz]);
    }
  // A box on the ellipse scaled by `k` (1 the outer face), from angle a0 to a1, `depth` deep inward, from y0 to y1.
  const ring = (k, a0, a1, depth, y0, y1, colour) => {
    const p0 = [rx * k * Math.cos(a0), rz * k * Math.sin(a0)],
      p1 = [rx * k * Math.cos(a1), rz * k * Math.sin(a1)],
      du = p1[0] - p0[0],
      dv = p1[1] - p0[1],
      len = Math.hypot(du, dv),
      nu = dv / len,
      nv = -du / len, // outward
      [x, z] = world((p0[0] + p1[0]) / 2 - (nu * depth) / 2, (p0[1] + p1[1]) / 2 - (nv * depth) / 2),
      rot = Math.atan2(-(du * -s + dv * c), du * c + dv * s);
    builder.box(x, y0, z, len + 0.06, y1 - y0, depth, colour, rot);
    return { x, z, len, rot };
  };
  const meanRadius = (rx + rz) / 2,
    cavea = 1 - arcade / meanRadius; // where the seating meets the corridor's back wall
  for (let b = 0; b < bays; b++) {
    const a0 = (b * TAU) / bays,
      a1 = ((b + 1) * TAU) / bays,
      am = (a0 + a1) / 2,
      gate = gateAt.has(b),
      [fx, fz] = world(rx * Math.cos(am), rz * Math.sin(am)),
      foot = Math.min(ground(fx, fz), at.y) - sink,
      pier = 0.26, // share of a bay its pier takes
      split = a0 + (a1 - a0) * pier;
    // the pier, the full height of the wall, and the arcade's arches between the piers, a band above each storey's opening
    ring(1, a0, split, arcade * 0.55, foot, wallTop - attic, shade(0.94 + random() * 0.1));
    for (let k = 0; k < storeys; k++) {
      const y = at.y + (k + 1) * storey;
      ring(1, split, a1, 0.9, y - storey * 0.24, y, shade(1.04));
      ring(1.012, a0, a1, 1.4, y - 0.36, y, shade(1.14)); // the cornice between storeys
    }
    ring(1, a0, a1, arcade * 0.55, wallTop - attic, wallTop, shade(0.98)); // the attic
    ring(1, split, a1, 0.9, foot, at.y + 0.4, shade(0.86)); // the plinth under the open arch
    // the corridor's back wall behind the arcade, and the seating stepped down to the arena; a gateway goes through both
    if (!gate) {
      const back = ring(1 - arcade / meanRadius, a0, a1, 1.2, foot, wallTop - attic - 0.4, shade(0.84));
      if (addCollider) addCollider(back.x, back.z, back.len / 2, 0.6, back.rot);
      for (let t = 0; t < tiers; t++) {
        const k0 = D.arena + ((cavea - D.arena) * t) / tiers,
          k1 = D.arena + ((cavea - D.arena) * (t + 1)) / tiers,
          depth = (k1 - k0) * Math.hypot(rx * Math.cos(am), rz * Math.sin(am)),
          top = at.y + podium + ((wallTop - attic - 0.6 - at.y - podium) * (t + 1)) / tiers;
        ring(k1, a0, a1, depth + 0.05, at.y - 0.3, top, shade(t % 2 ? 0.98 : 1.06));
      }
    }
    ring(D.arena + 0.02, a0, a1, 0.9, at.y - 0.4, at.y + podium + (gate ? -podium + 0.6 : 0.9), shade(0.9)); // the podium
  }
  return { builder, arena: { rx: arenaX, rz: arenaZ }, gates, top: wallTop };
}
