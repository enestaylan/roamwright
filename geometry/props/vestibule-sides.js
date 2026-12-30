/**
 * The two short walls of a draught lobby, with a stone skirting on both faces. Its roof and what hangs across its mouth are separate parts.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 * import { vestibuleSides } from 'roamwright/geometry/props/vestibule-sides.js';
 *
 * const into = new GeometryBuilder();
 * vestibuleSides(into, {}); // a double door with a fixed light on each side
 * vestibuleSides(into, { wide: 2, way: 1, leaves: 1, deep: 1.6 }); // a side entrance
 * vestibuleSides(into, { wide: 5, deep: 6, leaves: 0, skirting: 0 }); // a covered passage
 *
 * buildThing(new GeometryBuilder(), 'windLobby', { wide: 4, deep: 2.4 }); // double doors
 * buildThing(new GeometryBuilder(), 'windLobby', { wide: 2, deep: 1.6, way: 1, leaves: 1, color: 0xa4baba }); // a shop
 * buildThing(new GeometryBuilder(), 'windLobby', { wide: 5, deep: 6, high: 4, leaves: 0, color: 0xc3a579 }); // a passage without doors
 *
 * buildThing(new GeometryBuilder(), 'weepingFig', { high: 2.1 }); // a lobby
 * buildThing(new GeometryBuilder(), 'weepingFig', { high: 1.35, boughs: 8, pot: { color: 0x476888 } }); // a window
 * buildThing(new GeometryBuilder(), 'weepingFig', { high: 3.6, boughs: 32, leaf: [0x869533, 0x50692b], pot: { color: 0xd2c588 } }); // a winter garden
 * ```
 *
 * @level part
 * @need a vestibule, a windbreak at an entrance, or the sides of a covered passage
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { standAt, within } from './craft.js';
import { leavesIn } from './hung-doors.js';
import { metalBench } from './sheet-metal.js';

const LIP = 0.012; // metres the stone stands proud of the plaster

/** The back of the passage at its joint, open to +z. Joints: `walls` at their feet, `lights` and `leaves` for hungLeaf, and `way` at the foot of the clear opening. */
export const vestibuleSides = definePart(
  'vestibuleSides',
  {
    wide: [4, 0.8, 40, 'm'],
    high: [2.5, 1.8, 8, 'm'], // clear to the soffit
    deep: [2.4, 0.4, 40, 'm'],
    edge: [0.21, 0.05, 1, 'm'],
    way: [null, 0.5, 12, 'm'], // between the two fixed lights, or the full span for an open passage
    leaves: [2, 0, 2],
    inset: [0.1, 0.04, 2, 'm'],
    skirting: [0.09, 0, 0.6, 'm'],
    color: [0xeee6d5],
    stone: [0x6d6256],
  },
  (into, own) => {
    const { wide, deep, high, leaves, inset, edge, skirting, color, stone } = own,
      span = wide - 2 * edge,
      way = own.way ?? (leaves ? Math.min(span, leaves * 0.95) : span),
      light = (span - way) / 2,
      z = deep - inset;
    if (span < 0.5 || way > span || (light > 0 && light < 0.21) || z <= 0 || !Number.isInteger(leaves))
      throw new RangeError('The sides, lights and doors must fit inside the vestibule.');
    const walls = [],
      lights = [];
    for (const hand of [-1, 1]) {
      const x = (hand * (wide - edge)) / 2,
        a = x - edge / 2,
        b = x + edge / 2;
      within(into, 'cloth', own, builder => metalBench(builder, own, color).casing([a, skirting, 0], [b, high, deep]));
      if (skirting)
        within(into, 'stone', own, builder => metalBench(builder, own, stone).casing([a - LIP, 0, 0], [b + LIP, skirting, deep + LIP]));
      walls.push(standAt(own, [x, 0, deep / 2], edge, deep, { high }));
      if (light) lights.push(...leavesIn(own, [(hand * (way + light)) / 2, 0, z], { wide: light, high, leaves: 1, hand: -hand }));
    }
    return {
      walls,
      lights,
      way: standAt(own, [0, 0, z], way, undefined, { high }),
      leaves: leavesIn(own, [0, 0, z], { wide: way, high, leaves }),
    };
  },
);
