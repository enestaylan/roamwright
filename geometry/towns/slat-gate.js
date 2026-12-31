/**
 * A gate of upright slats on two rails, as before a stadium, a yard or a stand: one leaf that hangs on a post, shut or turned open. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { slatGate } from 'roamwright/geometry/towns/slat-gate.js';
 *
 * const faces = new CityFaces();
 * slatGate(faces, { hinge: [0, 0], way: [1, 0], wide: 1.8 });
 * slatGate(faces, { hinge: [4, 0], way: [1, 0], wide: 1.8, open: 1.4, colour: 0x3b5a46 }); // turned open
 * ```
 *
 * @level part
 * @need a gate of steel slats, a tall gate to a stand, a yard or a stage door
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/** A leaf that does not say, metres; its paint sRGB. */
export const SLAT_GATE = Object.freeze({ wide: 1.8, high: 2.4, slat: 0.1, gap: 0.035, foot: 0.06, colour: 0x737e8a, wear: 0.4 });

const RAIL = 0.06, // metres high
  THICK = 0.012; // half as thick as a slat

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {object} o
 * @param {number[]} o.hinge `[x, z]`, the line it hangs on. @param {number[]} o.way `[x, z]`, of length one: which way it reaches when shut.
 * @param {number} [o.y=0] The ground there, metres. @param {number} [o.wide=1.8] @param {number} [o.high=2.4]
 * @param {number} [o.slat=0.1] The breadth of a slat, metres. @param {number} [o.gap=0.035] And of the slit beside it. @param {number} [o.foot=0.06] How high over the ground it hangs.
 * @param {number} [o.open=0] Radians it is turned open, to the left as one looks along `way` from its hinge if more than 0.
 * @param {number} [o.colour=0x737e8a] sRGB. @param {number} [o.wear=0.4] 0 to 1.
 * @returns {{ points: number[][], y0: number, y1: number, floor: boolean }} What it bars, for `createPrismField`.
 */
export function slatGate(
  faces,
  {
    hinge: [x, z],
    way: [wx, wz],
    y = 0,
    wide = SLAT_GATE.wide,
    high = SLAT_GATE.high,
    slat = SLAT_GATE.slat,
    gap = SLAT_GATE.gap,
    foot = SLAT_GATE.foot,
    open = 0,
    colour = SLAT_GATE.colour,
    wear = SLAT_GATE.wear,
  },
) {
  const [cos, sin] = [Math.cos(open), Math.sin(open)],
    [ax, az] = [wx * cos + wz * sin, wz * cos - wx * sin],
    count = Math.max(1, Math.floor((wide + gap) / (slat + gap))),
    pitch = (wide + gap) / count;
  faces.place({ x, y, z, ax, az, nx: -az, nz: ax }, OPEN_SKY);
  faces.use(SURFACE.metal, C(colour), wear);
  for (let i = 0; i < count; i++) faces.slab([i * pitch, i * pitch + pitch - gap], [foot, high], [-THICK, THICK], SIDE.all);
  for (const v of [foot + 0.18, high * 0.52, high - 0.24]) {
    faces.slab([0, wide], [v, v + RAIL], [THICK, 0.045]);
    faces.slab([0, wide], [v, v + RAIL], [-0.045, -THICK], SIDE.all);
  }
  const at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out];
  return { points: [at(0, -0.045), at(0, 0.045), at(wide, 0.045), at(wide, -0.045)], y0: y, y1: y + high, floor: false };
}
