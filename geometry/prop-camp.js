// The furniture of an army's camp or a siege line besides its tents: fodder stacks, a weapon rack, a cookfire, a well and a
// trough, a woodpile, a watch brazier, a picketed horse and a raven. Each is built into a house kit's builders round the kit
// frame's origin, its front to +z. Worker-safe.
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { pickR } from '../math/random.js';
import { C, TRS, stick } from './primitives.js';
import { HOUSE_PALETTE } from './house-kit-palette.js';

/**
 * The camp props, bound to a world's shapes, palette, haycock and horse.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.haycock - The haycock (`createHaycock`), the fodder stacks' hay.
 * @param {Function} [o.horse] - A still horse cast into a builder, (builder, x, y, z, yaw, colour, R, graze); `propHorseUp`
 *   needs it.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders: `fodderStack(B, R, far)`, `propRack`, `propCookfire`,
 * `propDesertWell`, `propPlankTrough`, `propWoodpile(B, R, n)`, `propBrazier`; and, into one builder at a point and bearing,
 * `propHorseUp(builder, x, y, z, yaw, colour, R, graze)` and `propRaven(builder, x, y, z, yaw, scale)`.
 */
export function createCampProps({ shapes: U, palette = HOUSE_PALETTE, haycock, horse: stillHorse }) {
  const { hemp: HEMP } = palette;
  const _mA = new THREE.Matrix4();

  // The main rick and the loose forkful pulled from its foot share the same hay as the mown fields.
  function fodderStack(B, R, far = false) {
    const straw = C(0xb49e65, 0.07, R),
      gb = B.cloth,
      frame = gb.M;
    gb.M = _mA.multiplyMatrices(frame, TRS(0, -0.02, 0, 1.56, 1 + R() * 0.24, 1.37, R() * TAU));
    haycock(gb, far, straw);
    gb.M = _mA.multiplyMatrices(frame, TRS(1.28, -0.025, 0.76, 0.95, 0.31, 0.76, R() * TAU));
    haycock(gb, far, dim(straw, 0.89));
    gb.M = frame;
  }
  function propRack(B, R) {
    // spears stacked on a rack, shields leaning at its foot
    const w = C(0x4a3a2a),
      st = [0.5, 0.52, 0.56];
    for (const sx of [-1, 1]) {
      stick(B.wood, [sx * 0.9, 0, -0.35], [sx * 0.9, 1.5, 0], 0.035, w);
      stick(B.wood, [sx * 0.9, 0, 0.35], [sx * 0.9, 1.5, 0], 0.035, w);
    }
    B.wood.box(0, 1.45, 0, 2.0, 0.06, 0.06, w);
    for (let q = 0; q < 6; q++) {
      const x = -0.75 + q * 0.3;
      stick(B.wood, [x, 0, 0.5], [x, 2.3, -0.12], 0.02, C(0x6a5540, 0.15, R));
      B.cloth.add(U.cone6, st, TRS(x, 2.3, -0.12, 0.06, 0.24, 0.06, 0, -0.26));
    }
    for (let q = 0; q < 2; q++)
      B.cloth.add(U.cyl16, C(q ? 0x6a2a26 : 0x4a4640), TRS(-0.4 + q * 0.9, 0.42, -0.5, 0.8, 0.06, 0.8, 0, Math.PI / 2 - 0.35));
  }
  function propCookfire(B, R) {
    // an iron pot hung from a tripod, logs to sit on
    const w = C(0x3a2e22);
    for (let k = 0; k < 3; k++) stick(B.wood, [Math.cos(k * 2.094) * 0.95, 0, Math.sin(k * 2.094) * 0.95], [0, 1.9, 0], 0.03, w);
    stick(B.cloth, [0, 1.85, 0], [0, 0.95, 0], 0.012, [0.02, 0.02, 0.02]);
    B.cloth.add(U.sph, [0.025, 0.024, 0.023], TRS(0, 0.75, 0, 0.5, 0.42, 0.5));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + 0.6;
      B.wood.add(U.cyl, C(0x5a4632, 0.15, R), TRS(Math.cos(a) * 1.9, 0.2, Math.sin(a) * 1.9, 0.38, 1.3, 0.38, -a, 0, Math.PI / 2));
    }
  }

  function propDesertWell(B, R) {
    // a camp's well: a curb of rough fieldstones laid dry in two courses round a dark shaft, two forked posts carrying a beam with a
    // wooden pulley, the rope down it, a leather bucket left on the curb, and the trodden, splashed ground round it
    const st = C(0x9a8a70, 0.06, R),
      tim = C(0x4a3826, 0.1, R);
    for (let course = 0; course < 2; course++)
      for (let k = 0; k < 13; k++) {
        const a = ((k + course * 0.5) / 13) * Math.PI * 2 + (R() - 0.5) * 0.08,
          r = 1.05 + (R() - 0.5) * 0.06;
        B.stone.add(
          U.box,
          dim(st, 0.85 + R() * 0.3),
          TRS(Math.cos(a) * r, course * 0.34, Math.sin(a) * r, 0.5 + R() * 0.12, 0.36, 0.42, -a, (R() - 0.5) * 0.1),
        );
      }
    B.cloth.add(U.cyl16, [0.008, 0.009, 0.01], TRS(0, 0.3, 0, 1.7, 0.06, 1.7)); // the shaft, dark
    B.stone.add(U.cyl16, [0.11, 0.1, 0.085], TRS(0, -0.02, 0, 4.6, 0.04, 4.2)); // the wet, trodden ground round the curb
    for (const sx of [-1, 1]) {
      stick(B.wood, [sx * 1.45, -0.3, 0], [sx * 1.4, 2.25, 0], 0.075, tim); // a forked post
      stick(B.wood, [sx * 1.4, 2.0, 0], [sx * 1.6, 2.4, 0.04], 0.035, tim);
    }
    stick(B.wood, [-1.6, 2.28, 0], [1.6, 2.28, 0], 0.06, tim); // the beam
    B.wood.add(U.cyl, dim(tim, 0.8), TRS(0.2, 2.18, -0.09, 0.32, 0.06, 0.32, 0, Math.PI / 2)); // the pulley wheel
    stick(B.cloth, [0.2, 2.06, 0], [0.2, 0.3, 0], 0.012, HEMP); // the rope into the shaft
    stick(B.cloth, [0.2, 2.06, 0], [1.5, 0.4, 0.7], 0.012, HEMP); // and its end to the bucket
    B.cloth.add(U.taper, C(0x5a3a24, 0.1, R), TRS(1.5, 0.38, 0.7, 0.42, 0.38, 0.42, 0, Math.PI)); // the bucket, wide mouth up
    B.cloth.add(U.cyl16, [0.03, 0.035, 0.04], TRS(1.5, 0.34, 0.7, 0.36, 0.01, 0.36));
  }
  function propPlankTrough(B, R) {
    // a plank trough on two stones, its water dark in it, and the wet ground before it where the beasts stand; front is +z
    const wood = C(0x6a5034, 0.1, R);
    B.wood.box(0, 0.12, 0, 2.4, 0.06, 0.56, dim(wood, 0.85));
    for (const sz of [-1, 1]) B.wood.box(0, 0.12, sz * 0.26, 2.4, 0.34, 0.05, wood, 0, sz * 0.08);
    for (const sx of [-1, 1]) B.wood.box(sx * 1.18, 0.12, 0, 0.05, 0.34, 0.5, dim(wood, 0.9));
    B.cloth.box(0, 0.38, 0, 2.3, 0.02, 0.44, [0.04, 0.05, 0.055]); // the water, nearly to the brim
    for (const sx of [-1, 1]) B.stone.add(U.rock, C(0x8a7a62, 0.1, R), TRS(sx * 0.95, -0.08, 0, 0.45, 0.28, 0.6, R() * 3));
    B.stone.add(U.cyl16, [0.1, 0.09, 0.075], TRS(0, -0.02, 0.7, 3.2, 0.03, 1.2));
  }

  function propWoodpile(B, R, n = 9) {
    // split cordwood stacked between stakes, a chopping block and its axe
    const wd = [0x6a5540, 0x5a4632, 0x77614a];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < n - (j > 2 ? j - 2 : 0); i++) {
        const c = C(pickR(R, wd), 0.18, R);
        B.wood.add(
          U.cyl6,
          c,
          TRS(
            (i - n / 2 + 0.5 + (j % 2) * 0.5) * 0.3,
            0.14 + j * 0.25,
            -0.55 + (R() - 0.5) * 0.08,
            0.27 + R() * 0.05,
            1.1,
            0.26,
            0,
            Math.PI / 2,
          ),
        );
      }
    for (const sx of [-1, 1]) B.wood.box(sx * (n * 0.15 + 0.12), -0.2, 0, 0.08, 1.6, 0.08, C(0x4a3a2a));
    B.wood.add(U.cyl, C(0x5a4632), TRS(n * 0.15 + 1.2, -0.1, 0.5, 0.6, 0.6, 0.6));
    stick(B.wood, [n * 0.15 + 1.2, 0.5, 0.5], [n * 0.15 + 1.75, 0.95, 0.42], 0.035, C(0x6a5540), U.box);
    B.cloth.box(n * 0.15 + 1.2, 0.5, 0.5, 0.06, 0.2, 0.26, [0.3, 0.31, 0.33], 0.2);
    for (let q = 0; q < 5; q++)
      B.wood.add(
        U.cyl6,
        C(pickR(R, wd), 0.2, R),
        TRS(n * 0.15 + 0.6 + R() * 1.4, 0.02, 0.9 + R() * 0.8, 0.22, 0.5, 0.2, R() * 6, Math.PI / 2),
      );
  }
  function propBrazier(B, R) {
    // a watch brazier: an iron basket on three legs, dung coals banked in it
    const iron = [0.03, 0.03, 0.032];
    for (let k = 0; k < 3; k++)
      stick(
        B.cloth,
        [Math.cos(k * 2.094) * 0.42, 0, Math.sin(k * 2.094) * 0.42],
        [Math.cos(k * 2.094) * 0.22, 0.8, Math.sin(k * 2.094) * 0.22],
        0.035,
        iron,
        U.box,
      );
    B.cloth.add(U.cyl6, iron, TRS(0, 0.74, 0, 0.62, 0.3, 0.62));
    B.cloth.add(U.cyl6, iron, TRS(0, 0.62, 0, 0.4, 0.14, 0.4));
    B.cloth.add(U.sph, [0.2, 0.05, 0.02], TRS(0, 0.96, 0, 0.5, 0.22, 0.5));
    B.cloth.add(U.sph, [0.05, 0.04, 0.035], TRS(0.08, 1.0, 0.05, 0.3, 0.16, 0.34));
  }
  // A horse standing at a picket line, head up or down at its fodder: the horse a rider sits, cast where it stands.
  function propHorseUp(into, x, y, z, yaw, col, R, graze) {
    stillHorse(into, x, y, z, yaw, col, R, graze);
  }
  function propRaven(gb, x, y, z, yaw, s) {
    // a raven on the ground or a perch
    const k = [0.016, 0.016, 0.02],
      sn = Math.sin(yaw),
      cs = Math.cos(yaw);
    gb.add(U.sph, k, TRS(x, y + 0.08 * s, z, 0.3 * s, 0.32 * s, 0.6 * s, yaw, -0.5));
    gb.add(U.sph, k, TRS(x + sn * 0.25 * s, y + 0.4 * s, z + cs * 0.25 * s, 0.2 * s, 0.2 * s, 0.22 * s));
    gb.add(
      U.cone6,
      [0.05, 0.05, 0.05],
      TRS(x + sn * 0.33 * s, y + 0.49 * s, z + cs * 0.33 * s, 0.07 * s, 0.24 * s, 0.07 * s, yaw, Math.PI / 2 + 0.25),
    );
    gb.box(x - sn * 0.36 * s, y + 0.02 * s, z - cs * 0.36 * s, 0.17 * s, 0.03 * s, 0.4 * s, k, yaw, 0.5);
  }
  return { fodderStack, propBrazier, propCookfire, propDesertWell, propHorseUp, propPlankTrough, propRack, propRaven, propWoodpile };
}
