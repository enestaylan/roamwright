// The dead of a battlefield: a horse on its side and a soldier on the ground, as lofted bodies rather than blocks; and the arms
// strewn over the field, javelins stuck where they fell and shields lying flat. Worker-safe.
import * as THREE from 'three';
import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { C, TRS, stick } from './primitives.js';
import { createSculptor } from './sculpt.js';

/**
 * The battlefield props, bound to a world's shapes, sculptor and horse.
 * @param {object} o
 * @param {object} o.shapes - The unit shapes (`createUnitShapes`).
 * @param {Function} [o.loft] - The sculptor's loft (`createSculptor`); a plain sculptor's if not given.
 * @param {Function} [o.horse] - A still horse cast into a builder, (builder, x, y, z, yaw, colour, R, graze, lying);
 *   `propHorse` needs it.
 * @returns {object} `propHorse(builder, x, y, z, yaw, colour, R)`, a dead horse on its side, and `propFallen(builder, x, y, z,
 * yaw, colour, R)`, a fallen soldier, face up or down.
 */
export function createBattlefieldProps({ shapes: U, loft = createSculptor().loft, horse: stillHorse }) {
  const _mA = new THREE.Matrix4();
  function propHorse(into, x, y, z, yaw, col, R) {
    stillHorse(into, x, y, z, yaw, col, R, false, true);
  }
  function propFallen(gb, x, y, z, yaw, col, R) {
    const M0 = gb.M,
      face = R() < 0.5,
      M = new THREE.Matrix4()
        .makeTranslation(x, y + 0.13, z)
        .multiply(_mA.makeRotationY(yaw))
        .multiply(_mA.makeRotationX(face ? Math.PI / 2 : -Math.PI / 2))
        .multiply(_mA.makeTranslation(0, -0.95, 0));
    const skin = C(0xb98e6e, 0.2, R),
      steel = C(0x8a8d92),
      dk = dim(col, 0.5),
      boot = C(0x2a221c);
    gb.M = M;
    loft(
      gb,
      0,
      0,
      0,
      [
        [0.86, 0.13, 0.09, 0, 0, dk, 0],
        [0.98, 0.17, 0.11, 0, 0, col, 0],
        [1.2, 0.165, 0.1, 0, 0, col, 0],
        [1.4, 0.2, 0.105, 0, 0, col, 0],
        [1.5, 0.11, 0.08, 0, 0, col, 0],
        [1.56, 0.055, 0.055, 0, 0, skin, 0],
      ],
      8,
    );
    gb.add(U.sph, skin, TRS(0, 1.66, 0.01, 0.17, 0.22, 0.19));
    gb.add(U.dome, steel, TRS(0, 1.66, 0, 0.2, 0.26, 0.22));
    for (const s of [-1, 1]) {
      const a = (R() - 0.3) * 1.6,
        el = [s * (0.24 + Math.abs(Math.sin(a)) * 0.26), 1.42 - Math.cos(a) * 0.3, 0.02],
        ha = [el[0] + s * R() * 0.2, el[1] - Math.cos(a * 0.6) * 0.28, 0.05];
      stick(gb, [s * 0.2, 1.42, 0], el, 0.1, col);
      stick(gb, el, ha, 0.085, col);
      gb.add(U.sph, skin, TRS(ha[0], ha[1], ha[2], 0.09, 0.1, 0.07));
      const b = (R() - 0.5) * 0.5,
        kn = [s * 0.1 + b * 0.3, 0.5, 0.03],
        ft = [kn[0] + b * 0.4, 0.06, 0];
      stick(gb, [s * 0.09, 0.92, 0], kn, 0.15, dk);
      stick(gb, kn, ft, 0.12, boot);
      gb.add(U.sph, boot, TRS(ft[0], ft[1], ft[2] + 0.07, 0.11, 0.1, 0.24));
    }
    gb.M = M0;
  }
  return { propFallen, propHorse };
}

/** The arms left on a field: javelin shafts, shield boards and their iron bosses (sRGB hex). */
export const FIELD_ARMS = Object.freeze({ shaft: 0x7a6a4c, boards: Object.freeze([0x5a4632, 0x4a3a2e]), boss: 0x6a6d70 });

/**
 * Javelins stuck in the ground and shields lying flat, strewn over a field of `rx` by `rz` either side of (x, z).
 * @param {{ add: Function }} sink A builder.
 * @param {object} U The unit shapes (`cyl`, `dome`, and `stick`'s round one).
 * @param {() => number} R The stream they are drawn from.
 * @param {(x: number, z: number) => number} ground The ground's height, in the field's frame.
 * @param {{ x: number, z: number, rx: number, rz: number, x0?: number, z0?: number }} field Its middle and half-extents in its
 *   frame, and where that frame stands in the builder's (`x0`, `z0`, 0 if left out).
 * @param {number} javelins
 * @param {number} shields
 * @param {object} [o]
 * @param {number[]} [o.thrown=[-1, 0]] The way the javelins came from, a unit vector along x and z: they lean back towards it.
 * @param {Partial<typeof FIELD_ARMS>} [o.palette]
 */
export function strewArms(
  sink,
  U,
  R,
  ground,
  { x, z, rx, rz, x0 = 0, z0 = 0 },
  javelins,
  shields,
  { thrown = [-1, 0], palette = {} } = {},
) {
  const tones = { ...FIELD_ARMS, ...palette };
  for (let i = 0; i < javelins; i++) {
    const px = x + (R() - 0.5) * 2 * rx,
      pz = z + (R() - 0.5) * 2 * rz,
      y = ground(px, pz),
      back = 0.4 + R() * 0.7,
      side = (R() - 0.5) * 0.6,
      // back along the way they came, and a little to one side across it
      lean = [thrown[0] * back + thrown[1] * side, thrown[1] * back - thrown[0] * side];
    stick(sink, [x0 + px, y - 0.25, z0 + pz], [x0 + px + lean[0], y + 1.2 + R() * 0.5, z0 + pz + lean[1]], 0.014, C(tones.shaft, 0.1, R));
  }
  for (let i = 0; i < shields; i++) {
    const px = x + (R() - 0.5) * 2 * rx,
      pz = z + (R() - 0.5) * 2 * rz,
      tone = C(R() < 0.5 ? tones.boards[0] : tones.boards[1], 0.12, R);
    sink.add(U.cyl, tone, TRS(x0 + px, ground(px, pz) + 0.05, z0 + pz, 0.42, 0.06, 0.42, R() * TAU, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3));
    sink.add(U.dome, C(tones.boss, 0.1, R), TRS(x0 + px, ground(px, pz) + 0.08, z0 + pz, 0.09, 0.05, 0.09));
  }
}
