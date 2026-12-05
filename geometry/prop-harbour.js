// The furniture of a quay: sheer-legs with their windlass, and nets hung to dry on a rack. Each is built into a house kit's
// builders round the kit frame's origin, the water to +z. Worker-safe.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { C, TRS, stick } from './primitives.js';
import { HOUSE_PALETTE } from './house-kit-palette.js';
import { sackLying } from './prop-sacks.js';
import { sampleSurface as surf } from './sampled-surface.js';

/**
 * The harbour props, bound to a world's shapes and palette.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @returns {object} `propCrane(B, R, quarry)` (a quarry's lifts stone, not sacks) and `propNetRack(B, R)`.
 */
export function createHarbourProps({ shapes: U, palette = HOUSE_PALETTE }) {
  const { hemp: HEMP } = palette;
  // Sheer-legs on the quay, +z the water: two tapering poles of weathered timber standing in stone shoes, leaning out over the
  // edge and lashed where they cross; two guys back to rings in the paving; a block hung from the lashing, its fall down to the
  // hook and a sling of sacks, and the hauling part back to a windlass on its trestles, worked by handspikes.
  const CRANE = { head: [0, 6.9, 2.5], feet: 1.5, guyBack: 6.2, guySpread: 2.4, load: 2.1 }; // metres
  function propCrane(B, R, quarry = false) {
    const tim = C(0x7a6a56, 0.1, R),
      iron = [0.05, 0.05, 0.055],
      [hx, hy, hz] = CRANE.head;
    for (const sx of [-1, 1]) {
      stick(B.wood, [sx * CRANE.feet, 0.1, 0], [sx * 0.12, hy + 0.35, hz + 0.05], 0.32, dim(tim, 0.95 + sx * 0.05), U.taper);
      B.stone.box(sx * CRANE.feet, -0.1, 0, 0.7, 0.34, 0.7, C(0x6a645a, 0.05, R)); // its shoe
      B.trim.add(U.cyl6, iron, TRS(sx * CRANE.feet, 0.18, 0, 0.36, 0.08, 0.36)); // the iron band at its foot
      const ring = [sx * CRANE.guySpread, 0.02, -CRANE.guyBack];
      stick(B.trim, [hx, hy + 0.15, hz - 0.1], ring, 0.03, HEMP, U.box); // a guy
      B.trim.add(U.cyl6, iron, TRS(ring[0], -0.02, ring[2], 0.24, 0.06, 0.24));
    }
    for (let k = 0; k < 5; k++) B.trim.add(U.cyl6, HEMP, TRS(hx, hy - 0.05 + k * 0.07, hz, 0.42, 0.06, 0.42, 0, 0.35, 0)); // the lashing
    // the block: its wooden shell in an iron strop, the sheave showing at its sides
    B.trim.box(hx, hy - 0.55, hz, 0.05, 0.5, 0.05, iron);
    B.wood.box(hx, hy - 1.05, hz, 0.2, 0.5, 0.32, dim(tim, 0.8));
    B.trim.add(U.cyl16, dim(tim, 0.6), TRS(hx - 0.11, hy - 0.8, hz, 0.26, 0.02, 0.26, 0, 0, Math.PI / 2));
    // the fall to the hook, the sling and its two sacks
    const hook = [hx, CRANE.load + 1.0, hz];
    stick(B.trim, [hx, hy - 1.05, hz + 0.08], hook, 0.03, HEMP, U.box);
    B.trim.add(U.cone6, iron, TRS(hook[0], hook[1] - 0.22, hook[2], 0.12, 0.22, 0.12, 0, Math.PI, 0));
    B.trim.add(U.cyl6, iron, TRS(hook[0], hook[1] - 0.3, hook[2], 0.14, 0.04, 0.14, 0, Math.PI / 2, 0));
    for (const sx of [-0.32, 0.32]) {
      stick(B.trim, [hook[0], hook[1] - 0.28, hook[2]], [sx, CRANE.load + (quarry ? 0.5 : 0.3), hz + 0.05], 0.025, HEMP, U.box);
      stick(B.trim, [sx, CRANE.load + (quarry ? 0.5 : 0.3), hz + 0.05], [sx, CRANE.load - 0.02, hz + 0.05], 0.025, HEMP, U.box);
    }
    if (quarry) B.stone.box(hx, CRANE.load - 0.02, hz, 0.76, 0.52, 0.68, C(0xa49a84, 0.07, R));
    else
      for (let k = 0; k < 2; k++)
        sackLying(
          B.cloth,
          C(0x8a7a5a, 0.12, R),
          0,
          CRANE.load + k * 0.3,
          hz + (k - 0.5) * 0.08,
          Math.PI / 2 + (k - 0.5) * 0.2,
          0.85,
          0.48,
          0.32,
        );
    // the hauling part from the block back to the windlass: a drum on two trestles, the rope wound on it, handspikes in its head
    const wz = -1.6,
      wy = 1.0;
    stick(B.trim, [hx, hy - 0.85, hz - 0.1], [-0.2, wy + 0.18, wz], 0.03, HEMP, U.box);
    for (const sx of [-0.75, 0.75]) {
      stick(B.wood, [sx, 0, wz - 0.45], [sx, wy + 0.05, wz], 0.12, tim, U.box);
      stick(B.wood, [sx, 0, wz + 0.45], [sx, wy + 0.05, wz], 0.12, tim, U.box);
      B.wood.box(sx, 0, wz, 0.12, 0.1, 1.0, dim(tim, 0.85));
    }
    B.wood.add(U.cyl, dim(tim, 1.1), TRS(-0.85, wy, wz, 0.32, 1.7, 0.32, 0, 0, -Math.PI / 2));
    const coil = dim(HEMP, 0.72); // rope wound on, darkened by handling and tar
    B.cloth.add(U.cyl16, coil, TRS(-0.45, wy, wz, 0.4, 0.75, 0.4, 0, 0, -Math.PI / 2));
    for (let k = 0; k < 6; k++)
      B.cloth.add(U.cyl16, dim(coil, 0.85 + (k % 2) * 0.2), TRS(-0.42 + k * 0.13, wy, wz, 0.43, 0.06, 0.43, 0, 0, -Math.PI / 2)); // its turns
    for (const x of [-0.51, 0.3]) B.wood.add(U.cyl16, dim(tim, 0.9), TRS(x, wy, wz, 0.56, 0.06, 0.56, 0, 0, -Math.PI / 2)); // the drum's flanges
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + 0.3;
      stick(B.wood, [0.82, wy, wz], [0.82, wy + Math.sin(a) * 0.75, wz + Math.cos(a) * 0.75], 0.05, dim(tim, 1.15));
    }
  }
  function propNetRack(B, R) {
    // nets hung to dry over a pole between two posts, cork floats along their head-ropes
    const tim = C(0x4a3a2a, 0.15, R),
      net = C(pickR(R, [0x4a4436, 0x3e3a30, 0x55503e]), 0.1, R);
    for (const sx of [-1.6, 1.6]) B.wood.box(sx, -0.2, 0, 0.14, 2.2, 0.14, tim);
    B.wood.add(U.cyl6, tim, TRS(-1.75, 1.95, 0, 0.1, 3.5, 0.1, 0, 0, -Math.PI / 2));
    for (const sg of [-1, 1])
      surf(
        B.cloth,
        6,
        3,
        (u, v) => [(u - 0.5) * 3.1, 1.95 - v * (1.6 + 0.2 * Math.sin(u * 9)), sg * (0.04 + v * 0.35) + Math.sin(u * 7 + v * 3) * 0.06],
        net,
        { flip: sg > 0, back: dim(net, 0.7) },
      );
    for (let k = 0; k < 7; k++) B.cloth.add(U.sph, C(0xb09a6a, 0.1, R), TRS(-1.35 + k * 0.45, 1.92, 0.08, 0.12, 0.09, 0.12));
    B.cloth.add(U.cyl16, net, TRS(1.2, 0, 1.0, 1.4, 0.35, 1.2, R() * 3));
  }

  // A boat of the harbours and shores from the ship kit, `len` metres long, of the kind a harbour has at that length (boatSpec);
  return { propCrane, propNetRack };
}
