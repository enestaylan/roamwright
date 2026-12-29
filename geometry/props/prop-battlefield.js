/**
 * The dead of a battlefield: a soldier on the ground, a lofted body rather than blocks (its dead horses are
 * rendering/animals/animal-horse-still.js's); and the arms strewn over the field, javelins stuck where they fell and shields lying flat.
 * Worker-safe.
 *
 * ```js
 * const shapes = createUnitShapes(),
 *   { propFallen } = createBattlefieldProps({ shapes });
 * propFallen(into, 2, 0, 1, 0.6, [0.25, 0.08, 0.06], mulberry32(4)); // who fell, where, and in what colour
 * strewArms(into, { ...shapes, ...createFigureUnitShapes() }, mulberry32(3), groundAt, { x: 0, z: 0, rx: 9, rz: 5, javelins: 12, shields: 6, thrown: [0, 1] });
 * ```
 *
 * @level place
 * @need a field after a battle, with the fallen, javelins in the ground and shields
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { createSculptor } from '../shapes/sculpt.js';

/**
 * The battlefield props, bound to a world's shapes and sculptor.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @returns {object} `propFallen(builder, x, y, z,
 * yaw, colour, R)`, a fallen soldier, face up or down.
 */
export function createBattlefieldProps({ shapes, loft = createSculptor().loft }) {
  const _mA = new THREE.Matrix4();
  function propFallen(builder, x, y, z, yaw, col, random) {
    const outerFrame = builder.M,
      face = random() < 0.5,
      M = new THREE.Matrix4()
        .makeTranslation(x, y + 0.13, z)
        .multiply(_mA.makeRotationY(yaw))
        .multiply(_mA.makeRotationX(face ? Math.PI / 2 : -Math.PI / 2))
        .multiply(_mA.makeTranslation(0, -0.95, 0));
    const skin = C(0xb98e6e, 0.2, random),
      steel = C(0x8a8d92),
      dark = dim(col, 0.5),
      boot = C(0x2a221c);
    builder.M = M;
    loft(
      builder,
      0,
      0,
      0,
      [
        [0.86, 0.13, 0.09, 0, 0, dark, 0],
        [0.98, 0.17, 0.11, 0, 0, col, 0],
        [1.2, 0.165, 0.1, 0, 0, col, 0],
        [1.4, 0.2, 0.105, 0, 0, col, 0],
        [1.5, 0.11, 0.08, 0, 0, col, 0],
        [1.56, 0.055, 0.055, 0, 0, skin, 0],
      ],
      8,
    );
    builder.add(shapes.sph, skin, TRS(0, 1.66, 0.01, 0.17, 0.22, 0.19));
    builder.add(shapes.dome, steel, TRS(0, 1.66, 0, 0.2, 0.26, 0.22));
    for (const side of [-1, 1]) {
      const a = (random() - 0.3) * 1.6,
        el = [side * (0.24 + Math.abs(Math.sin(a)) * 0.26), 1.42 - Math.cos(a) * 0.3, 0.02],
        ha = [el[0] + side * random() * 0.2, el[1] - Math.cos(a * 0.6) * 0.28, 0.05];
      stick(builder, [side * 0.2, 1.42, 0], el, 0.1, col);
      stick(builder, el, ha, 0.085, col);
      builder.add(shapes.sph, skin, TRS(ha[0], ha[1], ha[2], 0.09, 0.1, 0.07));
      const b = (random() - 0.5) * 0.5,
        kn = [side * 0.1 + b * 0.3, 0.5, 0.03],
        ft = [kn[0] + b * 0.4, 0.06, 0];
      stick(builder, [side * 0.09, 0.92, 0], kn, 0.15, dark);
      stick(builder, kn, ft, 0.12, boot);
      builder.add(shapes.sph, boot, TRS(ft[0], ft[1], ft[2] + 0.07, 0.11, 0.1, 0.24));
    }
    builder.M = outerFrame;
  }
  return { propFallen };
}

/** The arms left on a field: javelin shafts, shield boards and their iron bosses (sRGB hex). */
export const FIELD_ARMS = Object.freeze({ shaft: 0x7a6a4c, boards: Object.freeze([0x5a4632, 0x4a3a2e]), boss: 0x6a6d70 });

/**
 * Javelins stuck in the ground and shields lying flat, strewn over a field of `rx` by `rz` either side of (x, z).
 * @param {{ add: Function }} sink A builder.
 * @param {object} shapes The unit shapes (`cyl`, `dome`, and `stick`'s round one).
 * @param {() => number} random The stream they are drawn from.
 * @param {(x: number, z: number) => number} ground The ground's height, in the field's frame.
 * @param {object} options
 * @param {number} options.x The field's middle in its frame, metres.
 * @param {number} options.z
 * @param {number} options.rx Its half-extents, metres.
 * @param {number} options.rz
 * @param {number} [options.x0=0] Where that frame stands in the builder's.
 * @param {number} [options.z0=0]
 * @param {number} options.javelins
 * @param {number} options.shields
 * @param {number[]} [options.thrown=[-1, 0]] The way the javelins came from, a unit vector along x and z: they lean back towards it.
 * @param {Partial<typeof FIELD_ARMS>} [options.palette]
 */
export function strewArms(
  sink,
  shapes,
  random,
  ground,
  { x, z, rx, rz, x0 = 0, z0 = 0, javelins, shields, thrown = [-1, 0], palette = {} },
) {
  const tones = { ...FIELD_ARMS, ...palette };
  for (let i = 0; i < javelins; i++) {
    const px = x + (random() - 0.5) * 2 * rx,
      pz = z + (random() - 0.5) * 2 * rz,
      y = ground(px, pz),
      back = 0.4 + random() * 0.7,
      side = (random() - 0.5) * 0.6,
      // back along the way they came, and a little to one side across it
      lean = [thrown[0] * back + thrown[1] * side, thrown[1] * back - thrown[0] * side];
    stick(
      sink,
      [x0 + px, y - 0.25, z0 + pz],
      [x0 + px + lean[0], y + 1.2 + random() * 0.5, z0 + pz + lean[1]],
      0.014,
      C(tones.shaft, 0.1, random),
    );
  }
  for (let i = 0; i < shields; i++) {
    const px = x + (random() - 0.5) * 2 * rx,
      pz = z + (random() - 0.5) * 2 * rz,
      tone = C(random() < 0.5 ? tones.boards[0] : tones.boards[1], 0.12, random);
    sink.add(
      shapes.cyl,
      tone,
      TRS(x0 + px, ground(px, pz) + 0.05, z0 + pz, 0.42, 0.06, 0.42, random() * TAU, (random() - 0.5) * 0.3, (random() - 0.5) * 0.3),
    );
    sink.add(shapes.dome, C(tones.boss, 0.1, random), TRS(x0 + px, ground(px, pz) + 0.08, z0 + pz, 0.09, 0.05, 0.09));
  }
}
