/**
 * A door of planks shut in its frame, for a cabin, a cellar, a hut or a gate's wicket: strap hinges with their studs, a lock and a handle; and a
 * round light with a metal rim for the wall beside it. For a door that swings on a cue there is `createCalledDoor`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { plankDoor, roundLight } from 'roamwright/geometry/props/plank-door.js';
 *
 * const into = new GeometryBuilder();
 * plankDoor(into, { at: standing(0, 0, 0), wide: 0.9, high: 2, hinged: 'left' });
 * roundLight(into, { at: standing(1.4, 1.4, 0), wide: 0.5 });
 * ```
 *
 * @level part
 * @need a plank door in its frame with hinges, a lock and a handle; a porthole or a round window with a brass rim
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { bentRod } from './turned.js';
import { sidesFor } from '../meshes/round-sides.js';

const OAK = 0x9b7951,
  PLANK = 0x6c5139,
  IRON = 0x50473b,
  BRASS = 0xb28b4e;

/** The door, its foot on the joint, its face to the joint's front. Joints: `handle`, and `head`, over its lintel. */
export const plankDoor = definePart(
  'plankDoor',
  {
    wide: [0.84, 0.2, 8, 'm'], // the leaf
    high: [2.01, 0.3, 12, 'm'],
    thick: [0.04, 0.01, 0.4, 'm'],
    planks: [6, 1, 60],
    frame: [0.12, 0, 1, 'm'], // how broad its posts and lintel are; 0 for the leaf alone
    hinged: ['left'], // as one sees it from its front, or 'right'
    straps: [2, 0, 12],
    reach: [0.68, 0.05, 1], // how far a strap reaches over the leaf
    studs: [4, 0, 40], // on each strap
    lock: [true],
    wear: [0.6, 0, 1],
    wood: [PLANK],
    posts: [OAK],
    iron: [IRON],
    metal: [BRASS], // studs and handle
  },
  (into, own) => {
    const { wide, high, thick, planks, frame, straps, reach, studs, lock, wood, posts, iron, metal, detail } = own,
      away = own.hinged === 'right' ? -1 : 1, // the way from its hinges to its lock
      hang = (-away * wide) / 2,
      face = thick / 2,
      grip = [hang + away * wide * 0.86, high * 0.51];
    within(into, 'wood', own, builder => {
      const { board } = joinersBench(builder, own, wood),
        count = detail > 1 ? 1 : planks,
        plank = wide / count;
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * plank;
        board([x, 0.01, 0], [x, high, 0], plank - (count > 1 ? 0.004 : 0), thick, { across: [1, 0, 0] });
      }
      if (!frame) return;
      const { board: post } = joinersBench(builder, { ...own, seed: own.seed + 1 }, posts),
        out = (wide + frame) / 2 + 0.004;
      for (const side of [-1, 1]) post([side * out, 0, 0], [side * out, high + 0.01, 0], frame, thick * 3, { across: [1, 0, 0] });
      post([-out - frame * 0.75, high + 0.01 + frame / 2, 0], [out + frame * 0.75, high + 0.01 + frame / 2, 0], frame, thick * 3.4, {
        across: [0, 1, 0],
      });
    });
    within(into, 'iron', own, builder => {
      const { board } = joinersBench(builder, { ...own, detail: Math.max(1, detail) }, iron),
        bright = C(metal);
      for (let i = 0; i < straps; i++) {
        const y = high * (straps > 1 ? 0.17 + (0.69 * i) / (straps - 1) : 0.5),
          z = face + 0.006;
        board([hang, y, z], [hang + away * wide * reach, y, z], 0.07, 0.014, { across: [0, 1, 0] });
        if (detail) continue;
        board([hang, y - 0.07, z + 0.008], [hang, y + 0.07, z + 0.008], 0.034, 0.034, { across: [1, 0, 0] }); // the knuckle it turns on
        for (let j = 0; j < studs; j++) {
          const x = hang + away * wide * reach * ((j + 0.7) / (studs + 0.2));
          bentRod(builder, [[x, y, z], [x, y, z + 0.016]], { thick: 0.026, across: [0, 1, 0], sides: 6 }, bright); // prettier-ignore
        }
      }
      if (!lock || detail > 1) return;
      const [x, y] = grip,
        z = face + 0.05;
      board([x, y - 0.11, face + 0.012], [x, y + 0.11, face + 0.012], 0.09, 0.024, { across: [1, 0, 0] });
      bentRod(builder, [[x, y + 0.03, face], [x, y + 0.03, z], [x - away * 0.04, y + 0.03, z + 0.012], [x - away * 0.18, y + 0.026, z]], { thick: 0.028, across: [0, 1, 0], sides: 6 }, bright); // prettier-ignore
    });
    return {
      handle: standAt(own, [grip[0], grip[1] + 0.03, face + 0.06]),
      head: standAt(own, [0, high + frame, 0], wide + 2 * frame, thick * 3),
    };
  },
);

/** A round light set in a wall, its middle on the joint, looking to the joint's front: a pane, dark or lit by its colour, in a riveted rim. Joint: `pane`. */
export const roundLight = definePart(
  'roundLight',
  {
    wide: [0.5, 0.05, 8, 'm'], // across its rim
    rim: [0.056, 0.004, 1, 'm'], // how broad that is
    out: [0.03, 0, 1, 'm'], // how far it stands out of the wall
    rivets: [8, 0, 60],
    board: [0.65, 0, 10, 'm'], // the block of wood it is let into, across; 0 for none
    wear: [0.6, 0, 1],
    pane: [0x252625],
    metal: [0x7d5c3a],
    wood: [0x392e24],
  },
  (into, own) => {
    const { wide, rim, out, rivets, board: block, pane, metal, wood, detail } = own,
      round = (wide - rim) / 2,
      sides = Math.max(8, sidesFor(wide / 2, detail)),
      on = (a, z, r = round) => [r * Math.sin(a), r * Math.cos(a), z],
      ring = Array.from({ length: sides }, (_, i) => on((i / sides) * TAU, out));
    if (block)
      within(into, 'wood', own, builder => {
        const { board } = joinersBench(builder, own, wood);
        for (const side of [-1, 1])
          board([-block / 2, (side * block) / 4, 0], [block / 2, (side * block) / 4, 0], block / 2, 0.04, { across: [0, 1, 0] });
      });
    within(into, 'iron', own, builder => {
      bentRod(builder, ring, { thick: rim * 0.7, wide: rim, across: [0, 0, 1], sides: detail ? 4 : 6, closed: true }, C(metal));
      for (let i = 0; i < (detail ? 0 : rivets); i++) {
        const a = ((i + 0.5) / rivets) * TAU;
        bentRod(
          builder,
          [on(a, out), on(a, out + rim * 0.5)],
          { thick: rim * 0.34, across: [1, 0, 0], sides: 5 },
          C(metal).map(v => v * 1.3),
        );
      }
      bentRod(builder, [[0, 0, out - 0.012], [0, 0, out]], { thick: round * 2, across: [0, 1, 0], sides }, C(pane)); // prettier-ignore
    });
    return { pane: standAt(own, [0, 0, out], wide - 2 * rim, wide - 2 * rim) };
  },
);
