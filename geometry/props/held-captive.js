/**
 * Somebody or something taken into a wall and held there: a gaunt body straining out of it at the waist, its head bowed or thrown back, a man's or a
 * beast's, horned or not, arms that claw at the air, and what holds it wound over its breast and throat.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { heldCaptive } from 'roamwright/geometry/props/held-captive.js';
 *
 * heldCaptive(into, { at: standing(0, 0, 0.4), size: 2.1, seed: 9 });
 * ```
 *
 * @level part
 * @need a prisoner grown into a wall, a statue that struggles out of the stone, or a beast held by roots
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, createFigureUnitShapes, defaultUnitShapes, stick, TRS } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';
import { within } from './craft.js';

let figure = null;
const SOCKET = [0.02, 0.02, 0.022];

/** The captive, coming out of the wall at its joint towards +z, the wall's foot at y 0. No joints of its own. */
export const heldCaptive = definePart(
  'heldCaptive',
  {
    size: [1.8, 0.3, 60, 'm'], // how tall it would stand
    up: [null, 0, 60, 'm'], // how high its breast is; about half its height, if not said
    hide: [[0x4a5a4a, 0x8a8478, 0x2a2428, 0x6a4a3a, 0x9a9486]], // a colour, or a list one is taken from
    beastly: [0.45, 0, 1], // how likely it has a muzzle
    horned: [0.5, 0, 1], // and each horn
    arms: [0.78, 0, 1], // and each arm free
    binds: [5, 0, 20], // how many roots or cords go over it
    bind: [0x54453a],
  },
  (into, own) => {
    const { size, up, hide: hides, beastly, horned, arms, binds, bind } = own,
      chance = mulberry32(own.seed),
      hide = C(Array.isArray(hides) ? hides[(chance() * hides.length) | 0] : hides, 0.06, chance),
      dark = dim(hide, 0.72),
      y = up ?? size * (0.35 + chance() * 0.25),
      yaw = (chance() - 0.5) * 0.38,
      out = 0.132 * size; // how far its breast is out of the wall
    figure ??= createFigureUnitShapes();
    within(into, 'cloth', own, builder => {
      const shapes = defaultUnitShapes(),
        // a shape by its middle and its size, all as shares of the captive's height
        put = (shape, color, [x, high, z], [wide, tall, deep], ...turns) =>
          builder.add(shape, color, TRS(x * size, y + high * size, out + z * size, wide * size, tall * size, deep * size, ...turns)),
        limb = (from, to, thick, color, shape = shapes.taper) => {
          const [foot, end] = [from, to].map(([x, high, z]) => [x * size, y + high * size, out + z * size]);
          stick(builder, foot, end, thick * size, color, shape);
        },
        head = [0, 0.6, 0.161],
        near = (dx, dy, dz) => [head[0] + dx, head[1] + dy, head[2] + dz];
      put(shapes.taper, dark, [0, -0.22, -0.06], [0.36, 0.38, 0.28], yaw, 0.18);
      put(figure.torso, hide, [0, 0.02, 0], [0.46, 0.42, 0.32], yaw, 0.26);
      for (const side of [-1, 1]) put(shapes.sph, hide, [side * 0.22, 0.34, 0.04], [0.16, 0.15, 0.15]);
      limb([0, 0.42, 0.11], head, 0.085, dark);
      put(figure.head, dim(hide, 1.08), head, [0.21, 0.25, 0.23], yaw, -0.28 + chance() * 0.45);
      put(shapes.box, dim(hide, 1.14), near(0, 0.04, 0.09), [0.15, 0.035, 0.07], yaw); // its brow
      if (chance() < beastly) put(shapes.taper, dim(hide, 0.92), near(0, -0.03, 0.11), [0.13, 0.17, 0.11], yaw, Math.PI / 2 + 0.15);
      else put(shapes.taper, dim(hide, 0.88), near(0, -0.09, 0.06), [0.12, 0.09, 0.12], yaw, Math.PI);
      for (const side of [-1, 1]) {
        put(shapes.sph, SOCKET, near(side * 0.048, 0.02, 0.1), [0.03, 0.022, 0.03]);
        if (chance() < horned) {
          const bend = near(side * 0.19, 0.27, -0.04);
          limb(near(side * 0.07, 0.11, 0), bend, 0.036, dim(hide, 0.58));
          limb(bend, near(side * 0.24, 0.44, 0.02), 0.022, dim(hide, 0.48), shapes.cone6);
        }
        if (chance() >= arms) continue;
        const elbow = [side * 0.34, 0.26 + chance() * 0.18, 0.3],
          hand = [side * 0.3, elbow[1] + (chance() - 0.25) * 0.24, 0.55];
        limb([side * 0.23, 0.34, 0.04], elbow, 0.068, hide);
        put(shapes.sph, dark, elbow, [0.095, 0.095, 0.095]);
        limb(elbow, hand, 0.052, hide);
        put(shapes.box, hide, [hand[0], hand[1] - 0.02, hand[2]], [0.07, 0.035, 0.08], yaw);
        for (let finger = 0; finger < 4; finger++) {
          const x = hand[0] + (finger - 1.5) * 0.026;
          limb([x, hand[1] + 0.005, hand[2] + 0.04], [x, hand[1] - 0.033, hand[2] + 0.095], 0.013, dark);
        }
      }
      for (let k = 0; k < binds; k++) {
        const high = y + (k * 0.16 - 0.16) * size,
          thick = (0.03 + chance() * 0.025) * size,
          wall = -0.42 * size, // back in the wall, wherever its face is
          off = () => (chance() - 0.5) * 0.3 * size;
        sweepTube(
          builder,
          [
            [0.52 * size, high + off(), wall],
            [0.16 * size, high + 0.04 * size, out + 0.19 * size],
            [-0.16 * size, high - 0.03 * size, out + 0.18 * size],
            [-0.52 * size, high + off(), wall],
          ],
          {
            sides: 6,
            clockwise: true,
            radius: along => thick * (1 - 0.7 * along),
            color: dim(C(bind, 0.08, chance), 1.15),
            shade: () => 0.86 + 0.28 * chance(),
          },
        );
      }
    });
    return {};
  },
);
