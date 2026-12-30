/**
 * The furniture of an army's camp or a siege line besides its tents: fodder stacks, a weapon rack, a cookfire, a well and a trough, a
 * woodpile, a watch brazier and a raven. Each is built into a house kit's builders round the kit frame's origin, its front to +z.
 * Worker-safe.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { pickR } from '../../math/numbers/random.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { HOUSE_PALETTE } from '../builder/house-kit-palette.js';
import { hearthRing } from './hearth-parts.js';
import { STREET, standInStreet } from './street-kinds.js';
import { buildFrom } from './barrel-kind.js';

/**
 * The camp props, bound to a world's shapes, palette and haycock.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {object} [o.palette] - The house palette (`hemp` for rope, `cloths` and `awnings`, sRGB hex choices); a house kit's
 *   `palette`, or the kit's default (`HOUSE_PALETTE`).
 * @param {Function} o.haycock - The haycock (`createHaycock`), the fodder stacks' hay.
 * @returns {object} Builders, each (B, R, ...) into a kit's builders: `fodderStack(B, R, far)`, `propRack`, `propCookfire`,
 * `propDesertWell`, `propPlankTrough`, `propWoodpile(B, R, n)`, `propBrazier` and `hearthRing(kit, random, options)`.
 */
export function createCampProps({ shapes, palette = HOUSE_PALETTE, haycock }) {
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
  function propRack(builders, random) {
    // spears stacked on a rack, shields leaning at its foot
    const w = C(0x4a3a2a),
      st = [0.5, 0.52, 0.56];
    for (const sx of [-1, 1]) {
      stick(builders.wood, [sx * 0.9, 0, -0.35], [sx * 0.9, 1.5, 0], 0.035, w);
      stick(builders.wood, [sx * 0.9, 0, 0.35], [sx * 0.9, 1.5, 0], 0.035, w);
    }
    builders.wood.box(0, 1.45, 0, 2.0, 0.06, 0.06, w);
    for (let q = 0; q < 6; q++) {
      const x = -0.75 + q * 0.3;
      stick(builders.wood, [x, 0, 0.5], [x, 2.3, -0.12], 0.02, C(0x6a5540, 0.15, random));
      builders.cloth.add(shapes.cone6, st, TRS(x, 2.3, -0.12, 0.06, 0.24, 0.06, 0, -0.26));
    }
    for (let q = 0; q < 2; q++)
      builders.cloth.add(shapes.cyl16, C(q ? 0x6a2a26 : 0x4a4640), TRS(-0.4 + q * 0.9, 0.42, -0.5, 0.8, 0.06, 0.8, 0, Math.PI / 2 - 0.35));
  }
  function propCookfire(B, R) {
    // an iron pot hung from a tripod, logs to sit on, as a street's or a camp's many are seen; whoever lays a hearth under it does so with
    // `hearthRing`
    const seats = [0, 1, 2].map(() => R());
    buildFrom(STREET, B, 'cookfire', { hearth: null, detail: 2 });
    seats.forEach((chance, k) => {
      const a = k * 2.1 + 0.6;
      standInStreet(B, 'logSeat', {
        x: Math.cos(a) * 1.9,
        z: Math.sin(a) * 1.9,
        yaw: -a - Math.PI / 2,
        seed: 1 + ((chance * 1e6) | 0),
      });
    });
  }

  function propDesertWell(builders, random) {
    // a camp's well: a curb of rough fieldstones laid dry in two courses round a dark shaft, two forked posts carrying a beam with a
    // wooden pulley, the rope down it, a leather bucket left on the curb, and the trodden, splashed ground round it
    const st = C(0x9a8a70, 0.06, random),
      tim = C(0x4a3826, 0.1, random);
    for (let course = 0; course < 2; course++)
      for (let k = 0; k < 13; k++) {
        const a = ((k + course * 0.5) / 13) * Math.PI * 2 + (random() - 0.5) * 0.08,
          r = 1.05 + (random() - 0.5) * 0.06;
        builders.stone.add(
          shapes.box,
          dim(st, 0.85 + random() * 0.3),
          TRS(Math.cos(a) * r, course * 0.34, Math.sin(a) * r, 0.5 + random() * 0.12, 0.36, 0.42, -a, (random() - 0.5) * 0.1),
        );
      }
    builders.cloth.add(shapes.cyl16, [0.008, 0.009, 0.01], TRS(0, 0.29, 0, 1.7, 0.06, 1.7)); // the shaft, dark
    builders.stone.add(shapes.cyl16, [0.11, 0.1, 0.085], TRS(0, -0.02, 0, 4.6, 0.04, 4.2)); // the wet, trodden ground round the curb
    for (const sx of [-1, 1]) {
      stick(builders.wood, [sx * 1.45, -0.3, 0], [sx * 1.4, 2.25, 0], 0.075, tim); // a forked post
      stick(builders.wood, [sx * 1.4, 2.0, 0], [sx * 1.6, 2.4, 0.04], 0.035, tim);
    }
    stick(builders.wood, [-1.6, 2.28, 0], [1.6, 2.28, 0], 0.06, tim); // the beam
    builders.wood.add(shapes.cyl, dim(tim, 0.8), TRS(0.2, 2.18, -0.09, 0.32, 0.06, 0.32, 0, Math.PI / 2)); // the pulley wheel
    stick(builders.cloth, [0.2, 2.06, 0], [0.2, 0.3, 0], 0.012, HEMP); // the rope into the shaft
    stick(builders.cloth, [0.2, 2.06, 0], [1.5, 0.4, 0.7], 0.012, HEMP); // and its end to the bucket
    builders.cloth.add(shapes.taper, C(0x5a3a24, 0.1, random), TRS(1.5, 0.38, 0.7, 0.42, 0.38, 0.42, 0, Math.PI)); // the bucket, wide mouth up
    builders.cloth.add(shapes.cyl16, [0.03, 0.035, 0.04], TRS(1.5, 0.34, 0.7, 0.36, 0.01, 0.36));
  }
  function propPlankTrough(B, R) {
    // a plank trough on two stones, its water dark in it, and the wet ground before it where the beasts stand; front is +z
    const wood = C(0x6a5034, 0.1, R);
    B.wood.box(0, 0.12, 0, 2.4, 0.06, 0.56, dim(wood, 0.85));
    for (const sz of [-1, 1]) B.wood.box(0, 0.12, sz * 0.26, 2.4, 0.34, 0.05, wood, 0, sz * 0.08);
    for (const sx of [-1, 1]) B.wood.box(sx * 1.18, 0.12, 0, 0.05, 0.34, 0.5, dim(wood, 0.9));
    B.cloth.box(0, 0.38, 0, 2.3, 0.02, 0.44, [0.04, 0.05, 0.055]); // the water, nearly to the brim
    for (const sx of [-1, 1]) B.stone.add(shapes.rock, C(0x8a7a62, 0.1, R), TRS(sx * 0.95, -0.08, 0, 0.45, 0.28, 0.6, R() * 3));
    B.stone.add(shapes.cyl16, [0.1, 0.09, 0.075], TRS(0, -0.02, 0.7, 3.2, 0.03, 1.2));
  }

  function propWoodpile(builders, random, n = 9) {
    // split cordwood stacked between stakes, a chopping block and its axe
    const woods = [0x6a5540, 0x5a4632, 0x77614a];
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < n - (j > 2 ? j - 2 : 0); i++) {
        const c = C(pickR(random, woods), 0.18, random);
        builders.wood.add(
          shapes.cyl6,
          c,
          TRS(
            (i - n / 2 + 0.5 + (j % 2) * 0.5) * 0.3,
            0.14 + j * 0.25,
            -0.55 + (random() - 0.5) * 0.08,
            0.27 + random() * 0.05,
            1.1,
            0.26,
            0,
            Math.PI / 2,
          ),
        );
      }
    for (const sx of [-1, 1]) builders.wood.box(sx * (n * 0.15 + 0.12), -0.2, 0, 0.08, 1.6, 0.08, C(0x4a3a2a));
    builders.wood.add(shapes.cyl, C(0x5a4632), TRS(n * 0.15 + 1.2, -0.1, 0.5, 0.6, 0.6, 0.6));
    stick(builders.wood, [n * 0.15 + 1.2, 0.5, 0.5], [n * 0.15 + 1.75, 0.95, 0.42], 0.035, C(0x6a5540), shapes.box);
    builders.cloth.box(n * 0.15 + 1.2, 0.5, 0.5, 0.06, 0.2, 0.26, [0.3, 0.31, 0.33], 0.2);
    for (let q = 0; q < 5; q++)
      builders.wood.add(
        shapes.cyl6,
        C(pickR(random, woods), 0.2, random),
        TRS(n * 0.15 + 0.6 + random() * 1.4, 0.02, 0.9 + random() * 0.8, 0.22, 0.5, 0.2, random() * 6, Math.PI / 2),
      );
  }
  // A watch brazier: an iron bowl on three legs, dung coals banked in it, their fire the world's own.
  const propBrazier = builders => void standInStreet(builders, 'brazier', { detail: 2, coals: { ember: 0xb8521e, detail: 1, count: 15 } });
  return {
    fodderStack,
    hearthRing: (kit, random, options) => hearthRing(kit, random, { shapes, ...options }),
    propBrazier,
    propCookfire,
    propDesertWell,
    propPlankTrough,
    propRack,
    propWoodpile,
  };
}
