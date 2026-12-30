/**
 * A machine that serves whoever stands before it: a tall case with a lit head for its name, a screen that leans back in a recess, keys, slots with a light round
 * them and a tray. Told small or large it is a bank's machine, one for tickets or for parking, or a post one checks in at.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { serviceMachine } from 'roamwright/geometry/props/service-machine-parts.js';
 *
 * serviceMachine(new GeometryBuilder(), { wide: 0.7, high: 1.9, color: 0x1f4e79, keys: 0, screen: [0.5, 0.42] }); // for tickets
 * ```
 *
 * @level part
 * @need a cash machine, a ticket machine or a machine for parking
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { addSheet, writeShared } from './shared-corners.js';

const BACK = [[0, 0, -1]], // a side nobody sees
  SHELF = 0.95, // metres over the floor: where one's hands are
  DARK = 0x101214,
  SLOT = [0.09, 0.012]; // metres of the slot for a card

/** The machine, its back at the joint. Joints: `head`, the lit field for its name, `screen`, the middle of its screen, `before`, where one stands. */
export const serviceMachine = definePart(
  'serviceMachine',
  {
    wide: [0.75, 0.3, 2, 'm'],
    deep: [0.6, 0.2, 1.5, 'm'],
    high: [2.05, 1.2, 3, 'm'],
    head: [0.3, 0, 1, 'm'], // how high the lit field over it is
    screen: [[0.34, 0.26]], // metres, wide and high
    keys: [1, 0, 1], // 0 where one touches the screen only
    color: [0x2b5f8c],
    face: [0xc3c7c9], // of the metal in its recess
    lit: [0x2b6fb0], // of the field its name stands on
    shows: [0x1d5f92], // of the screen
    mark: [0x59d38a], // of the light round its slots
  },
  (into, own) => {
    const { wide, deep, high, head, screen, keys, color, face, lit, shows, mark, detail } = own,
      [x, front, sunk] = [wide / 2, deep, deep * 0.62],
      rim = 0.06,
      top = high - head - 0.04, // of its recess
      [across, tall] = [Math.min(screen[0], wide - rim * 2 - 0.04), Math.min(screen[1], top - SHELF - 0.12)],
      lean = 0.1, // metres the screen's foot stands before its head
      foot = SHELF + 0.08;
    within(into, 'iron', own, builder => {
      const { casing } = metalBench(builder, own, color);
      casing([-x, 0.06, 0], [x, SHELF - 0.04, front], { against: BACK });
      casing([-x + 0.03, 0, 0.03], [x - 0.03, 0.06, front - 0.04], { tone: 0.35, ease: 0 });
      for (const side of [-1, 1]) casing([Math.min(side * x, side * (x - rim)), SHELF - 0.04, 0], [Math.max(side * x, side * (x - rim)), top, front], { against: BACK }); // prettier-ignore
      casing([-x, top, 0], [x, high, front], { against: BACK });
    });
    within(into, 'polished', own, builder => {
      const { casing, plate } = metalBench(builder, own, face);
      casing([-x + rim, SHELF - 0.04, sunk], [x - rim, SHELF, front + 0.03]); // the shelf before it
      casing([-x + rim, SHELF, 0.04], [x - rim, top, sunk - lean - 0.02], { ease: 0, tone: 0.8 });
      plate([0, SHELF, sunk], [0, foot + tall + 0.06, sunk - lean], across + 0.06, 0.02, { ease: 0, tone: 0.7 });
      if (keys && detail < 2) {
        const [left, near] = [-0.075, sunk + (front - sunk) * 0.75];
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 4; k++) {
            const [kx, kz] = [left + k * 0.05, near - row * 0.034];
            casing([kx - 0.019, SHELF, kz - 0.012], [kx + 0.019, SHELF + 0.009, kz + 0.012], { ease: 0, tone: k === 3 ? 0.45 : 1.1 });
          }
      }
      casing([-across * 0.45, SHELF * 0.72, front], [across * 0.45, SHELF * 0.72 + 0.09, front + 0.025], { against: BACK }); // what it hands out comes here
    });
    // what shines: its head, its screen, the light round its slots
    const quad = (stuff, shade, points, normal) =>
      within(into, stuff, own, builder => {
        const [corners, triangles] = [[], []];
        addSheet(corners, triangles, points, normal);
        writeShared(builder, corners, triangles, C(shade));
      });
    const upright = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], // prettier-ignore
      forth = [0, 0, 1];
    if (head) quad('glow', lit, upright(-x + 0.03, x - 0.03, high - head, high - 0.03, front + 0.003), forth);
    const slope = lean / (foot + tall + 0.06 - SHELF),
      leansAt = y => sunk - (y - SHELF) * slope + 0.013;
    quad(
      'glow',
      shows,
      [[-across / 2, foot, leansAt(foot)], [across / 2, foot, leansAt(foot)], [across / 2, foot + tall, leansAt(foot + tall)], [-across / 2, foot + tall, leansAt(foot + tall)]], // prettier-ignore
      [0, slope / Math.hypot(1, slope), 1 / Math.hypot(1, slope)],
    );
    const at = [across * 0.22, SHELF * 0.88],
      [w, h] = SLOT;
    quad('glow', mark, upright(at[0] - w / 2 - 0.012, at[0] + w / 2 + 0.012, at[1] - h / 2 - 0.012, at[1] + h / 2 + 0.012, front + 0.003), forth); // prettier-ignore
    quad('iron', DARK, upright(at[0] - w / 2, at[0] + w / 2, at[1] - h / 2, at[1] + h / 2, front + 0.005), forth);
    quad('iron', DARK, upright(-across * 0.4, across * 0.4, SHELF * 0.72 + 0.03, SHELF * 0.72 + 0.055, front + 0.027), forth);
    return {
      head: standAt(own, [0, high - head / 2 - 0.015, front + 0.005], wide - 0.14, undefined, { high: head * 0.6 }),
      screen: standAt(own, [0, foot + tall / 2, leansAt(foot + tall / 2) + 0.004], across, undefined, { high: tall }),
      before: standAt(own, [0, 0, front + 0.45], wide, 0.6, { turn: Math.PI }),
    };
  },
);
