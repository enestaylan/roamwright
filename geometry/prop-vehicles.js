// Carts and wagons of planked timber on spoked wheels, loaded with crates, barrels, sacks or sheaves or under a tilt, their
// shafts or pole to +z, built into a house kit's builders round the kit frame's origin. Worker-safe.
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { mulberry32, pickR } from '../math/random.js';
import { contactShadowPad } from './catenary-canvas.js';
import { C, TRS, stick } from './primitives.js';
import { HOUSE_PALETTE } from './house-kit-palette.js';
import { sackLying } from './prop-sacks.js';
import { sampleSurface as surf } from './sampled-surface.js';

// Where each wheel of a cart and of a wagon turns, in the vehicle's frame: [x, axle height, z, radius], metres. A vehicle that moves
// (`createVehicleTrains`) is built without them and has them turned as it rolls.
export const CART_WHEELS = [
    [-0.84, 0.56, 0, 0.56],
    [0.84, 0.56, 0, 0.56],
  ],
  WAGON_WHEELS = [
    [-0.98, 0.62, 1.25, 0.62],
    [-0.98, 0.7, -1.2, 0.7],
    [0.98, 0.62, 1.25, 0.62],
    [0.98, 0.7, -1.2, 0.7],
  ];

/**
 * The vehicle props, bound to a world's shapes, kit frame and palette, and to the loads they carry.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} o.kitPush - The house kit frame's push (`createHouseKit`).
 * @param {Function} o.kitPop - The house kit frame's pop.
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.propCrates - The trade props' crates (`createTradeProps`).
 * @param {Function} o.stavedBarrel - The trade props' barrel.
 * @param {Function} o.sheaf - The sheaf (`createSheaf`), a harvest wagon's load.
 * @returns {object} `propCart(B, R, wheels)`, `propWagon(B, R, tilt, wheels, poleTip)` (`tilt`: true a canvas tilt, 'empty'
 * an open bed, else a load; `wheels: false` leaves the wheels to be turned apart), and `propWheel(B, x, y, z, radius, colour)`.
 */
export function createVehicleProps({ shapes: U, kitPush, kitPop, palette = HOUSE_PALETTE, propCrates, stavedBarrel, sheaf }) {
  const { hemp: HEMP } = palette;
  const _wheelOffset = new THREE.Matrix4();
  const IRON_STRAP = [0.03, 0.028, 0.026];
  const isUprightVehicle = B => !B.wood.M || B.wood.M.elements[5] > 0.85;

  // Builds a planked wagon/cart bed with dark recessed lengthwise plank seams.
  function plankedBed(B, y, width, thickness, length, col, plankCount) {
    const seam = dim(col, 0.42),
      plankW = width / plankCount;
    B.wood.box(0, y, 0, width - 0.015, thickness * 0.72, length - 0.015, seam);
    for (let i = 0; i < plankCount; i++) {
      const px = -width * 0.5 + (i + 0.5) * plankW;
      B.wood.box(px, y + thickness * 0.22, 0, plankW - 0.012, thickness * 0.78, length, dim(col, 0.94 + (i % 2) * 0.11));
    }
  }

  // Builds a two-board wooden sideboard with a recessed dark horizontal plank seam.
  function plankedSideboard(B, x, y, thickness, height, length, col) {
    const seam = dim(col, 0.44),
      boardH = height * 0.5;
    B.wood.box(x, y, 0, thickness * 0.78, height - 0.01, length - 0.01, seam);
    B.wood.box(x, y, 0, thickness, boardH - 0.008, length, dim(col, 0.96));
    B.wood.box(x, y + boardH + 0.004, 0, thickness, boardH - 0.008, length, dim(col, 1.05));
  }

  function propWheel(B, x, y, z, r, col) {
    B.wood.add(U.cyl16, col, TRS(x - 0.04, y, z, r * 2, 0.08, r * 2, 0, 0, -Math.PI / 2));
    B.cloth.add(U.cyl16, [0.02, 0.018, 0.016], TRS(x - 0.05, y, z, r * 2 + 0.04, 0.1, r * 2 + 0.04, 0, 0, -Math.PI / 2));
    B.wood.add(U.cyl16, dim(col, 1.2), TRS(x - 0.1, y, z, r * 1.74, 0.2, r * 1.74, 0, 0, -Math.PI / 2));
    B.wood.add(U.cyl6, dim(col, 0.6), TRS(x - 0.14, y, z, 0.2, 0.28, 0.2, 0, 0, -Math.PI / 2));
    for (let k = 0; k < 4; k++)
      B.wood.add(
        U.box,
        dim(col, 0.75),
        TRS(x + 0.07, y, z, 0.03, r * 1.7, 0.07, 0, (k * Math.PI) / 4, 0).multiply(_wheelOffset.makeTranslation(0, -0.5, 0)),
      );
  }
  // A two-wheeled cart, its shafts to +z; wheels: false leaves its wheels to be turned apart.
  function propCart(B, R, wheels = true) {
    const w = C(0x5a4632, 0.15, R),
      d = dim(w, 0.7);
    plankedBed(B, 0.66, 1.25, 0.08, 2.4, w, 4);
    for (const sx of [-1, 1]) {
      plankedSideboard(B, sx * 0.62, 0.74, 0.06, 0.44, 2.4, w);
      for (let k = -2; k <= 2; k++) B.wood.box(sx * 0.66, 0.74, k * 0.5, 0.05, 0.5, 0.07, d);
      B.trim.box(sx * 0.63, 0.74, -1.21, 0.055, 0.44, 0.055, IRON_STRAP); // rear corner iron strap
    }
    B.wood.box(0, 0.74, -1.2, 1.25, 0.44, 0.06, w);
    B.wood.box(0, 0.5, 0, 1.6, 0.1, 0.1, d);
    for (const sx of [-1, 1]) B.wood.box(sx * 0.48, 0.52, 1.95, 0.07, 0.07, 1.7, w, 0, 0.2);
    if (wheels) {
      for (const [x, y, z, r] of CART_WHEELS) propWheel(B, x, y, z, r, d);
      if (isUprightVehicle(B)) contactShadowPad(B.stain, { x: 0, y: 0.016, z: 0, width: 2.1, depth: 2.7, mode: 'uv', pattern: 1 });
    }
    const r = R();
    if (r < 0.4)
      for (let q = 0; q < 5; q++)
        sackLying(
          B.cloth,
          C(0x8a7a5a, 0.15, R),
          q === 4 ? 0 : ((q % 2) - 0.5) * 0.53,
          q === 4 ? 1.09 : 0.74,
          q === 4 ? -0.24 : -0.62 + (q >> 1) * 0.87,
          Math.PI / 2 + (R() - 0.5) * 0.14,
          0.94,
          0.52,
          0.37,
        );
    else if (r < 0.7) {
      kitPush(0, 0.76, -0.2, 0);
      propCrates(B, R, 2);
      kitPop();
      stavedBarrel(B, 0, 0.74, 0.7, 0.8, R, false);
    } else {
      const straw = mulberry32(Math.floor(R() * 0x100000000));
      for (const z of [-1.12, -0.03]) {
        // Three bundles on the deck and two nestled in their hollows, laid lengthwise between the sideboards.
        for (const [x, y] of [
          [-0.36, 0.93],
          [0, 0.93],
          [0.36, 0.93],
          [-0.18, 1.22],
          [0.18, 1.22],
        ]) {
          kitPush(x, y, z, -Math.PI / 2 + (straw() - 0.5) * 0.05, -Math.PI / 2);
          sheaf(B.cloth, straw, C(0xcdb97c, 0.12, straw), C(0xc29a45, 0.13, straw), straw() * 6.28, straw() * 30, false);
          kitPop();
        }
      }
    }
  }

  function propWagon(B, R, tilt = true, wheels = true, poleTip = [0, 0.08, 4.9]) {
    // a four-wheeled supply wagon, with or without its canvas tilt: the pole points to +z; wheels: false leaves its wheels to be
    // turned apart. A hitched wagon carries the pole at its team’s yoke or collars.
    const flatbed = tilt === 'flatbed', // a bare deck with shafts for a single draught animal
      w = C(0x5a4632, 0.15, R),
      d = dim(w, 0.7);
    plankedBed(B, 0.86, 1.5, 0.09, 3.8, w, 5);
    if (!flatbed)
      for (const sx of [-1, 1]) {
        plankedSideboard(B, sx * 0.75, 0.95, 0.06, 0.55, 3.8, w);
        for (let q = -3; q <= 3; q++) B.trim.box(sx * 0.79, 0.95, q * 0.58, 0.05, 0.62, 0.07, d);
        for (const sz of [-1.91, 1.91]) B.trim.box(sx * 0.76, 0.95, sz, 0.06, 0.55, 0.06, IRON_STRAP);
      }
    if (wheels) {
      for (const [x, y, z, r] of WAGON_WHEELS) propWheel(B, x, y, z, r, d);
      if (isUprightVehicle(B)) contactShadowPad(B.stain, { x: 0, y: 0.017, z: 0, width: 2.5, depth: 4.3, mode: 'uv', pattern: 1 });
    }
    if (!flatbed) for (const z of [-1.9, 1.9]) B.wood.box(0, 0.95, z, 1.5, 0.55, 0.06, w);
    for (const z of [1.25, -1.2]) B.wood.box(0, 0.58, z, 1.9, 0.1, 0.1, d);
    if (flatbed) {
      for (const side of [-1, 1]) stick(B.wood, [side * 0.65, 0.64, 1.85], [side * 0.49, 1.22, 5.2], 0.055, w, U.box);
    } else stick(B.wood, [0, 0.62, 1.9], poleTip, 0.09, w, U.box);
    if (tilt === 'empty') {
      for (const side of [-1, 1]) B.wood.box(side * 0.7, 0.59, 0, 0.15, 0.28, 3.8, dim(w, 0.38));
      return;
    }
    B.wood.box(0, 1.5, 1.7, 1.4, 0.06, 0.42, w);
    if (flatbed) {
      for (const side of [-1, 1]) B.wood.box(side * 0.54, 0.95, 1.7, 0.085, 0.55, 0.13, w);
      return;
    }
    if (tilt) {
      const cv = C(pickR(R, [0x9a968a, 0x8a867a, 0xa39c8a]), 0.08, R);
      // Ribbed canvas tilt with catenary dip between the five wooden hoops and stitched hoop-seam darkening.
      surf(
        B.cloth,
        10,
        10,
        (u, v) => {
          const a = Math.PI * u,
            dip = Math.abs(Math.sin(v * Math.PI * 5)),
            rib = 1 - 0.065 * dip;
          return [Math.cos(a) * 0.86 * rib, 1.45 + Math.sin(a) * 1.05 * rib - 0.04 * dip * Math.sin(a), (v - 0.5) * 3.7];
        },
        (u, v) => {
          const hoopSeam = 1 - 0.14 * Math.pow(Math.cos(v * Math.PI * 5), 6),
            hemShade = 1 - 0.1 * Math.pow(Math.cos(u * Math.PI), 4);
          return dim(cv, hoopSeam * hemShade);
        },
        { blend: true, flip: true, back: dim(cv, 0.35) },
      );
      // Taut hemp lashing cords tying the canvas tilt hem down to the sideboard cleats.
      for (const sx of [-1, 1]) {
        for (let q = -2; q <= 2; q++) {
          const z = q * 0.72;
          stick(B.trim, [sx * 0.85, 1.46, z], [sx * 0.78, 1.16, z], 0.014, HEMP, U.box);
        }
      }
      for (let q = 0; q < 3; q++)
        sackLying(
          B.cloth,
          C(0x8a7a5a, 0.15, R),
          (q - 1) * 0.42,
          0.92,
          -1.45 + (q % 2) * 0.3,
          Math.PI / 2 + (R() - 0.5) * 0.3,
          0.8,
          0.44,
          0.32,
        );
    } else if (R() < 0.5) {
      kitPush(0, 0.95, 0);
      for (let q = 0; q < 4; q++) stavedBarrel(B, ((q % 2) - 0.5) * 0.68, 0, -1.1 + (q >> 1) * 0.75, 0.82, R, false);
      kitPush(0, 0.05, 1.0, 0.2);
      propCrates(B, R, 2);
      kitPop();
      kitPop();
    } else
      for (let q = 0; q < 9; q++)
        B.cloth.add(
          U.sph,
          C(0x8a7a5a, 0.15, R),
          TRS(((q % 2) - 0.5) * 0.6, 1.12 + (q > 5 ? 0.32 : 0), -1.4 + (q % 6 >> 1) * 1.1, 0.62, 0.42, 0.9, R() * 0.4),
        );
  }
  return { propCart, propWagon, propWheel };
}
