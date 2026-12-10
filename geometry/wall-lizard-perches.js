import { mulberry32 } from '../math/random.js';

/** Floats per perch: position, horizontal outward normal, bearing from vertical, length, dart distance, clock offset, tint. */
export const WALL_PERCH_STRIDE = 10;

/**
 * Collect basking patches on straight vertical curtains as a fortification is built. Patch centres (u,v)
 * lie on the wall centreline; side +1 takes the right normal (dz,-dx) of the directed world run, -1 the opposite.
 * Spread is the patch's half-width in metres. The first animal occupies its centre; moving gives it a short dart.
 * world maps town coordinates to [x,z], ground gives height in world metres. finish returns transferable floats.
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
    for (const p of patches) {
      const u = p.u - u0,
        v = p.v - v0,
        centre = (u * du + v * dv) / span;
      if (Math.abs(u * dv - v * du) > 1e-5 * span || centre < 0 || centre > span) continue;
      const nx = tz * p.side,
        nz = -tx * p.side;
      for (let i = 0; i < p.count; i++) {
        let along = centre;
        if (i > 0) {
          const slot = Math.ceil(i / 2) - random() * 0.35;
          const spacing = p.spread / Math.ceil((p.count - 1) / 2);
          along += (i % 2 ? 1 : -1) * slot * spacing;
        }
        const size = length[0] + random() * (length[1] - length[0]),
          travel = p.moving && !i ? 0.1 + random() * 0.1 : 0;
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
