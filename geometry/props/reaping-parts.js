/**
 * What a scythe or a sickle has that no other tool has: its long swept blade, and the pegs its shaft is held by. The rest of it is a haft
 * and a collar (tool-parts.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shaftPegs, sweptBlade } from 'roamwright/geometry/props/reaping-parts.js';
 *
 * const into = new GeometryBuilder();
 * shaftPegs(into, { apart: 0.45 });
 * const { tip } = sweptBlade(into, { reach: 0.6, bows: 0.4 });
 * ```
 *
 * @level part
 * @need the blade of a scythe or a sickle; the pegs on a scythe's shaft
 * @module
 */
import { Matrix4 } from 'three';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { rod } from '../shapes/rod.js';
import { paint } from '../builder/stuff.js';
import { forgeBlade } from './forged-blade.js';

const STEEL = 0xc3cbc8,
  WOOD = 0x654e38,
  FLATS_X = [1, 0, 0],
  OUTWARD = new Matrix4().makeRotationX(Math.PI / 2); // z turned out of the haft, towards -y
const moved = ({ at }, frame) => (at ? at.clone().multiply(frame) : frame);

/**
 * A scythe's or a sickle's blade: `reach` from the haft to its point, `deep` across at its heel, bent back by `bows` of its reach towards the hand.
 * It goes out towards -y, `turn` about the haft from there, its edge to the hand. Joints: `tip`.
 */
export const sweptBlade = definePart(
  'sweptBlade',
  {
    reach: [0.78, 0.05, 3, 'm'],
    deep: [0.085, 0.008, 0.5, 'm'],
    bows: [0.3, 0, 1.4], // how far its point comes back towards the hand, a share of its reach
    thick: [0.008, 0.001, 0.08, 'm'],
    turn: [0, -Math.PI, Math.PI, 'radians'],
    steel: [STEEL],
  },
  (into, own) => {
    const { reach, deep, bows, thick, turn, steel, detail } = own,
      at = moved(own, new Matrix4().makeRotationZ(turn)),
      along = share => [0, -reach * Math.sin(share * 1.32) * 1.032, -bows * reach * (1 - Math.cos(share * 1.32)) * 1.33];
    inFrame(into, { ...own, at }, () =>
      forgeBlade(
        into,
        [
          [0, 0.45],
          [0.08, 0.92],
          [0.2, 1],
          [0.45, 0.88],
          [0.7, 0.62],
          [0.88, 0.34],
          [1, 0.03],
        ].map(([share, broad]) => [...along(share), deep * broad]),
        { steel: paint(into, steel), flat: FLATS_X, thick, steps: detail ? 1 : 3 },
      ),
    );
    return { tip: jointAt({ ...own, at }, 0, 0.01, 0.01, new Matrix4().makeTranslation(...along(1))) };
  },
);

/** The two short pegs a scythe's shaft is held by, `apart` along it, the lower one at the joint. They stand out towards -y. */
export const shaftPegs = definePart(
  'shaftPegs',
  {
    apart: [0.5, 0, 2, 'm'],
    count: [2, 1, 6],
    long: [0.13, 0.02, 0.6, 'm'],
    thick: [0.026, 0.005, 0.15, 'm'],
    turn: [0, -Math.PI, Math.PI, 'radians'],
    wood: [WOOD],
  },
  (into, own) => {
    const { apart, count, long, thick, turn, wood, detail } = own,
      color = paint(into, wood);
    for (let i = 0; i < count; i++) {
      const at = moved(
        own,
        new Matrix4()
          .makeRotationZ(turn)
          .multiply(new Matrix4().makeTranslation(0, 0, i * apart))
          .multiply(OUTWARD),
      );
      rod(
        into,
        { ...own, at },
        [
          [0, thick * 0.38, thick * 0.38, color],
          [long * 0.3, thick * 0.42, thick * 0.42, color],
          [long * 0.8, thick / 2, thick / 2, color],
          [long, thick * 0.4, thick * 0.4, color],
        ],
        detail ? 4 : 7,
      );
    }
    return {};
  },
);
