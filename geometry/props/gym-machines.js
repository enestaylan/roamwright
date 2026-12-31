/**
 * The machines of a conditioning room, one for each muscle: a seat of pads in a braced frame before a stack of plates, its cam and its arms, and the
 * trainer one strides on with a flywheel in its case.
 *
 * ```js
 * import { stackMachine, strideTrainer } from 'roamwright/geometry/props/gym-machines.js';
 *
 * stackMachine(into, { metal: 0xe9e8e4, pad: 0x9e2c32 }); // arms to push away, from the breast
 * stackMachine(into, { arms: 'down', high: 2.1 }); // to pull down from over the head
 * stackMachine(into, { arms: 'legs', lean: 0.7 }); // a roll before the shins
 * strideTrainer(into, { shown: null }); // switched off
 * ```
 *
 * @level part
 * @need a gym machine with a weight stack, a cross trainer
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { timber } from './timber.js';

const PLAIN = { step: Infinity, end: 1 },
  ARMS = ['push', 'down', 'legs'];

/**
 * A machine one sits in, facing +z, its stack beside the seat at -x. Its joint is the floor under its middle. Joints: `seat`; `grips`, the middle of what one takes hold
 * of or puts the shins behind; `weights`, the top of the stack.
 */
export const stackMachine = definePart(
  'stackMachine',
  {
    wide: [1.35, 0.9, 2.2, 'm'],
    deep: [1.35, 0.8, 2.6, 'm'],
    high: [1.65, 1.1, 2.6, 'm'], // of the frame over the stack
    seat: [0.48, 0.3, 0.8, 'm'],
    lean: [0.22, 0, 1.2, 'radians'], // of the back, away from +z
    arms: ['push'], // or 'down', a bar over the head; or 'legs', a roll before the shins
    plates: [12, 1, 30],
    cam: [0.17, 0, 0.5, 'm'], // the radius of the wheel the cable runs over; 0 for none
    metal: [0xe6e5e0],
    pad: [0x9e2c32],
    weights: [0x1e2023],
    plate: [0x23262a], // the small sheet on its head that tells how it is used; null for none
  },
  (into, own) => {
    const { wide, deep, high, seat, lean, arms, plates, cam, metal, pad, weights, plate: told, detail } = own;
    if (!ARMS.includes(arms)) throw new Error(`stackMachine has no arms "${arms}". They are one of ${ARMS.join(', ')}.`);
    const tower = -wide / 2 + 0.2, // the middle of the stack
      sits = tower + 0.55,
      back = -deep * 0.16,
      ease = detail ? 0 : 0.016,
      rest = [sits, seat + 0.04, back - 0.1],
      head = [sits, seat + 0.04 + Math.cos(lean) * 0.72, back - 0.1 - Math.sin(lean) * 0.72],
      grip = {
        push: [sits, seat + 0.5, back + 0.36],
        down: [sits, Math.max(seat + 1.1, high - 0.12), back + 0.24],
        legs: [sits, 0.2, back + 0.62],
      }[arms];
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal),
        z = back - 0.22;
      // two uprights and their head round the stack, on a long foot
      for (const side of [-1, 1]) plate([tower + side * 0.17, 0, z], [tower + side * 0.17, high, z], 0.06, 0.06);
      plate([tower - 0.2, high, z], [tower + 0.2, high, z], 0.1, 0.06, { across: [0, 0, 1] });
      for (const x of [tower, sits]) plate([x, 0.03, -deep / 2], [x, 0.03, deep / 2], 0.07, 0.05, { across: [1, 0, 0] });
      for (const at of [-deep / 2 + 0.05, deep / 2 - 0.05]) plate([tower - 0.17, 0.03, at], [sits + 0.24, 0.03, at], 0.06, 0.05);
      // the seat's post, and the brace that carries its back
      plate([sits, 0.03, back + 0.08], [sits, seat - 0.05, back + 0.08], 0.07, 0.07);
      plate([sits, 0.05, -deep / 2 + 0.08], [head[0], head[1] - 0.25, head[2] - 0.05], 0.06, 0.06);
      plate([tower + 0.17, seat + 0.1, z], [sits, seat + 0.1, back - 0.16], 0.05, 0.05);
      if (cam) {
        const wheel = [tower + 0.27, arms === 'legs' ? seat : arms === 'down' ? high - 0.2 : seat + 0.42, back - 0.02];
        tube([[wheel[0] - 0.02, wheel[1], wheel[2]], [wheel[0] + 0.02, wheel[1], wheel[2]]], { thick: cam * 2 }); // prettier-ignore
        plate([tower + 0.17, wheel[1], z], wheel, 0.05, 0.05);
      }
      if (arms === 'push')
        for (const side of [-1, 1]) {
          const x = sits + side * 0.34;
          tube([[x, high - 0.25, back - 0.12], [x, high - 0.25, grip[2]], [x, grip[1], grip[2]]], { thick: 0.045, bend: 0.12 }); // prettier-ignore
          if (side > 0) plate([tower + 0.17, high - 0.25, back - 0.12], [x + 0.02, high - 0.25, back - 0.12], 0.05, 0.05);
        }
      if (arms === 'down') {
        plate([tower, high - 0.02, z], [sits, high - 0.02, grip[2]], 0.05, 0.05);
        tube([[sits, high - 0.04, grip[2]], grip], { thick: 0.012 });
      }
      if (arms === 'legs') plate([sits + 0.2, seat - 0.06, back + 0.42], [sits + 0.2, 0.2, grip[2]], 0.05, 0.05);
    });
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, weights),
        each = 0.034,
        drawn = detail > 1 ? 1 : detail ? 3 : plates,
        z = back - 0.22;
      for (let i = 0; i < drawn; i++) {
        const thick = (each * plates) / drawn,
          y = 0.1 + (i + 0.5) * thick;
        plate([tower - 0.13, y, z], [tower + 0.13, y, z], 0.17, thick - (detail ? 0 : 0.006), { across: [0, 0, 1] });
      }
      const top = 0.1 + plates * each;
      if (detail < 2) tube([[tower, top, z], [tower, high, z]], { thick: 0.014 }); // prettier-ignore
      if (arms === 'push')
        for (const side of [-1, 1]) tube([[sits + side * 0.34, grip[1] - 0.02, grip[2]], [sits + side * 0.2, grip[1] - 0.02, grip[2]]], { thick: 0.036 }); // prettier-ignore
      if (arms === 'down') tube([[sits - 0.5, grip[1] - 0.07, grip[2]], [sits - 0.34, grip[1], grip[2]], [sits + 0.34, grip[1], grip[2]], [sits + 0.5, grip[1] - 0.07, grip[2]]], { thick: 0.03 }); // prettier-ignore
      if (told !== null)
        plate([tower - 0.12, high - 0.07, z + 0.034], [tower + 0.12, high - 0.07, z + 0.034], 0.1, 0.006, { across: [0, 1, 0] });
    });
    within(into, 'cloth', own, builder => {
      const cushion = (from, to, broad, thick = 0.07) =>
        timber(builder, from, to, { wide: broad, thick, ease, across: [1, 0, 0], ...PLAIN }, C(pad));
      cushion([sits, seat - 0.035, back - 0.08], [sits, seat - 0.02, back + 0.34], 0.36);
      cushion(rest, head, 0.3);
      if (arms === 'legs') timber(builder, [sits - 0.2, grip[1], grip[2]], [sits + 0.24, grip[1], grip[2]], { wide: 0.11, thick: 0.11, ease: detail ? 0 : 0.03, ...PLAIN }, C(pad)); // prettier-ignore
    });
    return {
      seat: standAt(own, [sits, seat, back + 0.12], 0.36, 0.42),
      grips: standAt(own, grip, 0.6),
      weights: standAt(own, [tower, 0.1 + plates * 0.034, back - 0.22], 0.26, 0.17),
    };
  },
);

/** One strides on it facing -z, a foot on either board, a hand on either lever. Its joint is the floor under its middle. Joints: `boards`, both feet; `panel`. */
export const strideTrainer = definePart(
  'strideTrainer',
  {
    long: [1.85, 1, 3, 'm'],
    wide: [0.62, 0.4, 1.2, 'm'],
    high: [1.62, 1, 2.2, 'm'], // of its levers
    wheel: [0.3, 0.1, 0.6, 'm'], // the radius of the flywheel's case
    metal: [0x3a3e43],
    cover: [0x202226],
    disc: [0x8f9498], // on the case
    shown: [0x7fb7c8], // what its panel shows; null for one that is off
  },
  (into, own) => {
    const { long, wide, high, wheel, metal, cover, disc, shown, detail } = own,
      front = -long / 2 + 0.3,
      rear = long / 2 - wheel - 0.05,
      board = side => [side * 0.13, 0.3 + side * 0.06, 0.02 + side * 0.12]; // one foot is up as the other is down
    within(into, 'iron', own, builder => {
      const { plate, tube } = metalBench(builder, own, metal);
      plate([0, 0.05, -long / 2 + 0.05], [0, 0.05, long / 2 - 0.05], 0.1, 0.07, { across: [1, 0, 0] });
      for (const z of [-long / 2 + 0.06, long / 2 - 0.06]) plate([-wide / 2, 0.03, z], [wide / 2, 0.03, z], 0.08, 0.055);
      plate([0, 0.05, front], [0, high - 0.3, front + 0.12], 0.09, 0.08);
      for (const side of [-1, 1]) {
        const [x, y, z] = board(side),
          swing = -side * 0.1;
        tube([[x, y - 0.03, z - 0.24], [side * 0.24, 0.55, front + 0.08], [side * 0.24, high, front + 0.16 + swing]], { thick: 0.04, bend: detail ? 0 : 0.1 }); // prettier-ignore
        tube([[x, y - 0.05, z - 0.2], [x, 0.05 + wheel + side * wheel * 0.45, rear]], { thick: 0.045, sunk: true }); // prettier-ignore
        tube([[side * 0.06, high - 0.42, front + 0.1], [side * 0.2, high - 0.42, front + 0.26]], { thick: 0.032 }); // prettier-ignore
      }
    });
    within(into, 'polished', own, builder => {
      const { tube, plate } = metalBench(builder, own, cover),
        shell = metalBench(builder, own, disc);
      tube([[-0.07, 0.07 + wheel, rear], [0.07, 0.07 + wheel, rear]], { thick: wheel * 2 }); // prettier-ignore
      if (detail < 2) for (const side of [-1, 1]) shell.tube([[side * 0.071, 0.07 + wheel, rear], [side * 0.082, 0.07 + wheel, rear]], { thick: wheel * 1.2 }); // prettier-ignore
      for (const side of [-1, 1]) {
        const [x, y, z] = board(side);
        plate([x, y, z - 0.2], [x, y, z + 0.2], 0.15, 0.035, { across: [1, 0, 0] });
      }
      plate([0, high - 0.32, front + 0.13], [0, high - 0.06, front + 0.06], 0.26, 0.05, { across: [1, 0, 0] });
    });
    if (shown !== null)
      within(
        into,
        'glow',
        own,
        builder =>
        timber(builder, [0, high - 0.25, front + 0.142], [0, high - 0.13, front + 0.11], { wide: 0.17, thick: 0.006, across: [1, 0, 0], ease: 0, ...PLAIN }, C(shown)), // prettier-ignore
      );
    return { boards: [-1, 1].map(side => standAt(own, board(side), 0.15, 0.4)), panel: standAt(own, [0, high - 0.06, front + 0.06], 0.26) };
  },
);
