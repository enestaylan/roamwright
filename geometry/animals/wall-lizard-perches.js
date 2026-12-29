/**
 * Finds warm places for lizards on the walls of a fort while it is built.
 *
 * ```js
 * const perches = wallLizardPerches({ patches: [{ u: 4, v: 0, side: 1, count: 2, spread: 1 }], world: (u, v) => [u, v], ground: groundAt, seed: 51 });
 * perches.curtain(0, 0, 10, 0, 3); // each stretch of wall as it is built: from, to and how thick
 * const places = perches.finish();
 * ```
 *
 * @level place
 * @need lizards that bask on the walls of a fort
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';

/** Floats per perch: position, horizontal outward normal, bearing from vertical, length, dart distance, clock offset, tint. */
export const WALL_PERCH_STRIDE = 10;

/**
 * Collect basking patches on straight vertical curtains as a fortification is built. Patch centres (u,v)
 * lie on the wall centreline; side +1 takes the right normal (dz,-dx) of the directed world run, -1 the opposite.
 * Spread is the patch's half-width in metres. The first animal occupies its centre; moving gives it a short dart.
 * world maps town coordinates to [x,z], ground gives height in world metres. finish returns transferable floats.
 *
 * @param {object} o
 * @param {number} o.seed Which places: the same seed, the same lizards.
 * @param {[number, number]} [o.length] How long the animals are, metres, from the least to the most.
 */
export function wallLizardPerches({ patches, world, ground, seed, length = [0.14, 0.2], height = [0.7, 2] }) {
  const random = mulberry32(seed),
    rows = [];
  function curtain(u0, v0, u1, v1, width) {
    const du = u1 - u0,
      dv = v1 - v0,
      span = Math.hypot(du, dv);
    if (!span) return;
    const [ax, az] = world(u0, v0),
      [bx, bz] = world(u1, v1);
    const tx = (bx - ax) / span,
      tz = (bz - az) / span;
    for (const patch of patches) {
      const u = patch.u - u0,
        v = patch.v - v0,
        centre = (u * du + v * dv) / span;
      if (Math.abs(u * dv - v * du) > 1e-5 * span || centre < 0 || centre > span) continue;
      const nx = tz * patch.side,
        nz = -tx * patch.side;
      for (let i = 0; i < patch.count; i++) {
        let along = centre;
        if (i > 0) {
          const slot = Math.ceil(i / 2) - random() * 0.35;
          const spacing = patch.spread / Math.ceil((patch.count - 1) / 2);
          along += (i % 2 ? 1 : -1) * slot * spacing;
        }
        const size = length[0] + random() * (length[1] - length[0]),
          travel = patch.moving && !i ? 0.1 + random() * 0.1 : 0;
        // Tower footings overlap the curtain ends. Leave the whole body and its excursion clear.
        if (Math.min(along, span - along) < 1 + size + travel) continue;
        const x = ax + tx * along + (nx * width) / 2,
          z = az + tz * along + (nz * width) / 2;
        const rise = height[0] + (i ? random() : 0.55) * (height[1] - height[0]);
        rows.push(x, ground(x, z) + rise, z, nx, nz, (random() - 0.5) * 2 * Math.PI, size, travel, random() * 32, random());
      }
    }
  }
  return { curtain, finish: () => new Float32Array(rows) };
}
