/**
 * The leaf of a door as a thing by itself: planks on ledges, with iron straps, hanging open on one hinge, leaning where it was put or lying where it fell.
 * A door in its doorway is a `house` part of a town (geometry/towns/house-kinds.js) or a room's (geometry/rooms/room-openings.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { plankLeaf } from 'roamwright/geometry/props/door-leaf.js';
 *
 * plankLeaf(new GeometryBuilder(), { wide: 1.1, high: 2.1 });
 * plankLeaf(new GeometryBuilder(), { split: 0.4, hangs: 0.06 }); // broken in, and off its upper hinge
 * ```
 *
 * It stands with its hinge along y at the joint and reaches out along +x, its face to +z.
 *
 * @level part
 * @need a door by itself: pulled back against a wall, broken in, fallen
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { joinersBench, standAt, within } from './craft.js';
import { IRON } from './fire-parts.js';
import { WOODEN } from './plank-top.js';

/** Planks side by side with ledges behind and iron straps before, hung at the joint. Joint: `latch`, at its free edge. */
export const plankLeaf = definePart(
  'plankLeaf',
  {
    wide: [1, 0.02, 8, 'm'],
    high: [2.05, 0.05, 12, 'm'],
    thick: [0.045, 0.01, 0.6, 'm'],
    planks: [6, 1, 40],
    straps: [2, 0, 6],
    ledges: [2, 0, 6], // the boards across its back
    split: [0, 0, 1], // how far the planks at its free edge are broken off
    hangs: [0, -0.6, 0.6, 'radians'], // how far it has sunk about its lower hinge
    ...WOODEN,
    wood: [0x553c2a],
    iron: [IRON],
  },
  (into, own) => {
    const { wide, high, thick, planks, straps, ledges, split, hangs, wood, iron, seed } = own,
      chance = mulberry32(seed ^ 0x51ed),
      each = wide / planks,
      [across, down] = [Math.cos(-hangs), Math.sin(-hangs)],
      lay = (x, y, z) => [x * across - y * down, x * down + y * across, z];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood);
      for (let i = 0; i < planks; i++) {
        const x = (i + 0.5) * each,
          torn = split && i / planks > 1 - split * 1.2 ? split * high * (0.25 + 0.4 * chance()) : 0;
        board(lay(x, i % 2 ? 0.006 : 0, 0), lay(x, high - torn, 0), each - 0.006, thick, { across: [across, down, 0] });
      }
      for (let i = 0; i < ledges; i++) {
        const y = high * (ledges === 1 ? 0.5 : 0.16 + (0.68 * i) / (ledges - 1));
        board(lay(0.03, y, -thick * 0.9), lay(wide - 0.05, y, -thick * 0.9), 0.12, thick * 0.8, { across: [-down, across, 0] });
      }
    });
    within(into, 'iron', own, builder => {
      const { board } = joinersBench(builder, own, iron);
      for (let i = 0; i < straps; i++) {
        const y = high * (straps === 1 ? 0.5 : 0.2 + (0.6 * i) / (straps - 1));
        board(lay(-0.03, y, thick / 2 + 0.005), lay(wide * 0.86, y, thick / 2 + 0.005), 0.055, 0.01, { across: [-down, across, 0] });
      }
    });
    return { latch: standAt(own, lay(wide, high * 0.5, 0)) };
  },
);
