/**
 * What one goes aboard by: a plank with cleats across it, from a quay up over a rail or from bank to bank, and a few steps knocked together of
 * boards for the other side of the rail.
 *
 * ```js
 * import { boardSteps, gangplank } from 'roamwright/geometry/props/boarding-parts.js';
 *
 * gangplank(into, { to: [0, 1.4, -3.3], wide: 0.8, cleats: 7 });
 * boardSteps(into, { high: 0.75, steps: 3 });
 * ```
 *
 * @level part
 * @need a plank to go aboard a ship by, a cleated ramp, a few wooden steps
 * @module
 */
import { Matrix4, Vector3 } from 'three';
import { definePart } from '../builder/assemble.js';
import { joinersBench, standAt, within } from './craft.js';

const WOOD = 0x6e5c44;

/** The plank, its foot at the joint and its head at `to`. Joints: `foot` and `head`, on the boards, their fronts along it, and up it. */
export const gangplank = definePart(
  'gangplank',
  {
    to: [[0, 1, -3]], // `[x, y, z]` metres, the top of its other end
    wide: [0.8, 0.1, 12, 'm'],
    thick: [0.06, 0.01, 1, 'm'],
    boards: [3, 1, 40], // side by side
    cleats: [7, 0, 200],
    cleat: [0.04, 0.005, 0.5, 'm'],
    wear: [0.5, 0, 1],
    wood: [WOOD],
  },
  (into, own) => {
    const { to, wide, thick, boards, cleats, cleat, wood, detail } = own,
      long = Math.hypot(...to),
      way = Math.atan2(to[0], to[2]),
      tilt = -Math.atan2(to[1], Math.hypot(to[0], to[2])),
      laid = new Matrix4().makeRotationY(way).multiply(new Matrix4().makeRotationX(tilt)),
      at = own.at ? own.at.clone().multiply(laid) : laid;
    within(into, 'wood', { ...own, at }, builder => {
      const { board, chance } = joinersBench(builder, own, wood),
        each = wide / boards;
      for (let i = 0; i < boards; i++) {
        const x = (i - (boards - 1) / 2) * each,
          short = detail ? 0 : 0.05 * chance();
        board([x, -thick / 2, short], [x, -thick / 2, long - short], each - 0.006, thick);
      }
      for (let i = 0; i < cleats; i++) {
        const z = (long * (i + 1)) / (cleats + 1);
        board([-wide * 0.45, cleat / 2, z], [wide * 0.45, cleat / 2, z], 0.05, cleat, { tone: 0.85 });
      }
    });
    const turn = way,
      head = new Vector3(...to).toArray();
    return { foot: standAt(own, [0, 0, 0], wide, undefined, { turn }), head: standAt(own, head, wide, undefined, { turn }) };
  },
);

/** Steps down towards their front, the back of the highest at the joint: treads on boards set on edge. Joint: `top`. */
export const boardSteps = definePart(
  'boardSteps',
  {
    high: [0.75, 0.05, 20, 'm'], // the highest tread
    steps: [3, 1, 60],
    tread: [0.32, 0.05, 2, 'm'],
    wide: [0.8, 0.1, 12, 'm'],
    thick: [0.04, 0.008, 0.5, 'm'],
    wear: [0.5, 0, 1],
    wood: [WOOD],
  },
  (into, own) => {
    const { high, steps, tread, wide, thick, wood } = own;
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let i = 0; i < steps; i++) {
        const top = (high * (steps - i)) / steps,
          z = tread * (i + 0.5);
        board([-wide / 2 - 0.02, top - thick / 2, z], [wide / 2 + 0.02, top - thick / 2, z], tread + 0.02, thick);
        // the board that closes it before, and the cheeks that bear it
        const close = [top / 2 - thick / 2, z + tread / 2 - thick];
        board([-wide / 2, ...close], [wide / 2, ...close], thick * 0.7, top - thick, { tone: 0.88 });
        for (const side of [-1, 1])
          board([side * (wide / 2 - thick), top / 2 - thick / 2, z - tread / 2], [side * (wide / 2 - thick), top / 2 - thick / 2, z + tread / 2], thick * 0.7, top - thick, { tone: 0.9 }); // prettier-ignore
      }
    });
    return { top: standAt(own, [0, high, tread / 2], wide, tread) };
  },
);
