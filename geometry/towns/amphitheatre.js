/**
 * An amphitheatre: an elliptical outer wall of arcaded storeys round a cavea of stepped stone seating that falls to a walled
 * arena, with gateways through the wall and the seats on the long and short axes. Every part is a box set on the ellipse, so it
 * goes into any geometry builder with the stone of the town it stands in.
 *
 * ```js
 * const { arena, gates } = buildAmphitheatre(into, { x: 0, z: 0, y: 0 }); // where one may stand, and the ways in
 * ```
 *
 * @level place
 * @need an arena with its rows of stone seats and gates
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor } from '../builder/primitives.js';

const UNEVEN = 0.012; // metres every other length of a ring is higher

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
  /** The arena's floor, raked sand level with `at.y`, in sRGB; none is laid if null. */
  floor: null,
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
  const settings = { ...AMPHITHEATRE_DEFAULTS, ...options },
    { rx, rz, bays, storeys, storey, attic, arcade, tiers, podium, gateBays, sink } = settings,
    ground = options.ground ?? (() => at.y),
    random = options.random ?? mulberry32(41),
    color = options.color ?? defaultColor,
    addCollider = options.addCollider ?? null,
    turn = at.turn ?? 0,
    cos = Math.cos(turn),
    sin = Math.sin(turn),
    shade = k => dim(color(settings.stone, settings.jitter, random), k),
    world = (u, v) => [at.x + u * cos + v * sin, at.z - u * sin + v * cos],
    wallTop = at.y + storeys * storey + attic,
    arenaX = rx * settings.arena,
    arenaZ = rz * settings.arena,
    gates = [],
    gateAt = new Set();
  if (settings.gates)
    for (let g = 0; g < settings.gates; g++) {
      const middle = Math.round((g * bays) / settings.gates);
      for (let k = -Math.floor(gateBays / 2); k < Math.ceil(gateBays / 2); k++) gateAt.add((middle + k + bays) % bays);
      const [gx, gz] = world(rx * Math.cos((middle * TAU) / bays), rz * Math.sin((middle * TAU) / bays));
      gates.push([gx, gz]);
    }
  // A box on the ellipse scaled by `k` (1 the outer face), from angle begin to end, `depth` deep inward, from y0 to y1.
  const ring = (k, begin, end, depth, y0, y1, colour) => {
    const p0 = [rx * k * Math.cos(begin), rz * k * Math.sin(begin)],
      p1 = [rx * k * Math.cos(end), rz * k * Math.sin(end)],
      du = p1[0] - p0[0],
      dv = p1[1] - p0[1],
      len = Math.hypot(du, dv),
      nu = dv / len,
      nv = -du / len, // outward
      [x, z] = world((p0[0] + p1[0]) / 2 - (nu * depth) / 2, (p0[1] + p1[1]) / 2 - (nv * depth) / 2),
      rot = Math.atan2(-(du * -sin + dv * cos), du * cos + dv * sin);
    // at the inner side the lengths go into each other: every other one is a little higher
    builder.box(x, y0, z, len + 0.002, y1 - y0 + (Math.round((begin * bays) / TAU) % 2) * UNEVEN, depth, colour, rot);
    return { x, z, len, rot };
  };
  const meanRadius = (rx + rz) / 2,
    cavea = 1 - arcade / meanRadius; // where the seating meets the corridor's back wall
  for (let b = 0; b < bays; b++) {
    const fromAngle = (b * TAU) / bays,
      toAngle = ((b + 1) * TAU) / bays,
      midAngle = (fromAngle + toAngle) / 2,
      gate = gateAt.has(b),
      [fx, fz] = world(rx * Math.cos(midAngle), rz * Math.sin(midAngle)),
      foot = Math.min(ground(fx, fz), at.y) - sink,
      pier = 0.26, // share of a bay its pier takes
      split = fromAngle + (toAngle - fromAngle) * pier;
    // the pier, the full height of the wall, and the arcade's arches between the piers, a band above each storey's opening
    ring(1, fromAngle, split, arcade * 0.55, foot, wallTop - attic, shade(0.94 + random() * 0.1));
    for (let k = 0; k < storeys; k++) {
      const y = at.y + (k + 1) * storey;
      ring(1, split, toAngle, 0.9, y - storey * 0.24, y - 0.1, shade(1.04));
      ring(1.012, fromAngle, toAngle, 1.4, y - 0.36, y, shade(1.14)); // the cornice between storeys
    }
    ring(1, fromAngle, toAngle, arcade * 0.55, wallTop - attic, wallTop, shade(0.98)); // the attic
    ring(1, split, toAngle, 0.9, foot, at.y + 0.4, shade(0.86)); // the plinth under the open arch
    // the corridor's back wall behind the arcade, and the seating stepped down to the arena; a gateway goes through both
    if (!gate) {
      const back = ring(1 - arcade / meanRadius, fromAngle, toAngle, 1.2, foot, wallTop - attic - 0.4, shade(0.84));
      if (addCollider) addCollider(back.x, back.z, back.len / 2, 0.6, back.rot);
      for (let t = 0; t < tiers; t++) {
        const k0 = settings.arena + ((cavea - settings.arena) * t) / tiers,
          k1 = settings.arena + ((cavea - settings.arena) * (t + 1)) / tiers,
          depth = (k1 - k0) * Math.hypot(rx * Math.cos(midAngle), rz * Math.sin(midAngle)),
          top = at.y + podium + ((wallTop - attic - 0.6 - at.y - podium) * (t + 1)) / tiers;
        // the topmost tier ends inside the corridor's wall, not in the plane of its face
        const into = t === tiers - 1 ? 0.3 : 0;
        ring(k1 - into / meanRadius, fromAngle, toAngle, depth + 0.05 - into, at.y - 0.3, top, shade(t % 2 ? 0.98 : 1.06));
      }
    }
    ring(settings.arena + 0.02, fromAngle, toAngle, 1.1, at.y - 0.4, at.y + podium + (gate ? -podium + 0.6 : 0.9), shade(0.9)); // the podium
  }
  if (settings.floor !== null) {
    const sand = color(settings.floor, 0.03, random),
      reach = settings.arena * 1.02, // to under the podium
      rim = b => world(rx * reach * Math.cos((b * TAU) / bays), rz * reach * Math.sin((b * TAU) / bays));
    for (let b = 0; b < bays; b++)
      for (const [x, z] of [[at.x, at.z], rim(b + 1), rim(b)]) builder.raw(x, at.y + 0.02, z, 0, 1, 0, ...sand); // prettier-ignore
  }
  return { builder, arena: { rx: arenaX, rz: arenaZ }, gates, top: wallTop };
}
