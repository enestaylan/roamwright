/**
 * A walk of boards on piles along a bank, as a part of a recipe: straight, bent, or right round a pond. It lies level and its piles go down to
 * whatever is under them. It says what carries a walker, what stops one, and where a lamp hangs. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { boardwalk } from 'roamwright/geometry/towns/boardwalk-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 2 }); // with `groundAt(x, z)` its piles reach the bed
 * boardwalk(into, { round: [22, 17], pieces: 36, tall: [5, 17, 27] }); // round a pond, three of its piles tall enough for a lamp
 * boardwalk(into, { points: [[0, 30], [8, 34], [20, 34]], wide: 2 });
 * ```
 *
 * @level part
 * @need a walk of boards on piles round a pond or along a bank
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { woodOf } from './front-parts.js';
import { uprightJoint } from './house-parts.js';
import { shaded } from './stonework-parts.js';
import { trodGround } from './yard-parts.js';

const LAP = 0.19, // metres the floor of one piece runs on under the next, so that no gap opens at a bend
  BOARD = 0.34;

// The corners of the walk: those told, or an ellipse's, whose last meets its first.
function cornersOf({ points, round, pieces }) {
  if (!round) return points;
  const [acrossX, acrossZ] = round;
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = (i * 2 * Math.PI) / pieces;
    return [acrossX * Math.cos(angle), acrossZ * Math.sin(angle)];
  });
}

/**
 * The walk. Its floor is at its joint. A pile stands at each corner, on the inner side of the bend (the left hand, where it runs straight), and a
 * rail from one to the next. Its joints: `lamps`, near the head of each tall pile, and `pieces`, the middle of each piece's floor.
 */
export const boardwalk = placedPart(
  'boardwalk',
  {
    points: [
      [
        [0, 0],
        [0, 8],
      ],
    ], // `[aside, ahead]`, metres
    round: [null], // in their place, half its breadth and half its depth: `[22, 17]`, once round
    pieces: [36, 3, 400], // of what goes round
    wide: [2.72, 0.4, 40, 'm'],
    pile: [0.21, 0.03, 4, 'm'],
    stands: [0.93, 0, 10, 'm'], // the highest an ordinary pile stands over the floor
    tall: [[]], // which piles hold a lamp, by their number
    lampHigh: [2.37, 0.5, 20, 'm'],
    rail: [0.32, 0, 10, 'm'], // over the floor; 0, none
    open: [5, 0, 400], // every so many piles it has no rail, for a boat or a net; 0, nowhere
    deep: [0.31, 0, 20, 'm'], // how far a pile goes into the ground
    wet: [0x514938], // the color of piles, rail and floor joists
    wood: [0x8b755b],
    moss: [0x66683c],
    mossy: [0.37, 0, 1], // the share of boards with moss at one end
    worn: [true], // dark where many have walked
    vary: [0.18, 0, 1],
    farStuff: ['wood'], // the builder of the floor's underside and the piles, which are seen from farther off than its boards
  },
  (into, own) => {
    const { wide, pile, tall, rail, open } = own,
      chance = mulberry32(own.seed),
      corners = cornersOf(own),
      [wet, moss] = [paint(into, own.wet), paint(into, own.moss)],
      wood = woodOf(into, own.wood),
      under = groundUnder(into, { at: own.at, onGround: true }),
      far = into[own.farStuff] ?? into.wood,
      { box, cone6, cyl, cyl6 } = into.shapes,
      heads = [],
      made = [],
      closed = Boolean(own.round);
    // a pile's place: beside its corner, to the left of the way the walk takes there
    const pileAt = i => {
      const [x, z] = corners[i],
        [toX, toZ] = i + 1 < corners.length ? corners[i + 1] : [2 * x - corners[i - 1][0], 2 * z - corners[i - 1][1]],
        long = Math.hypot(toX - x, toZ - z),
        off = wide / 2 - 0.08;
      if (closed) {
        const angle = (i * 2 * Math.PI) / own.pieces;
        return [x - Math.cos(angle) * off, z - Math.sin(angle) * off];
      }
      return [x + ((toZ - z) / long) * off, z - ((toX - x) / long) * off];
    };
    inFrame(into, own, () => {
      for (let i = 0; i < corners.length - (closed ? 1 : 0); i++) {
        const [x, z] = pileAt(i),
          lit = tall.includes(i),
          stands = lit ? own.lampHigh : own.stands * (0.42 + 0.58 * chance()),
          bed = Math.min(-0.2, under(x, z)) - own.deep;
        far.add(cyl, wet, TRS(x, bed, z, pile, stands - bed, pile));
        heads.push([x, z, lit]);
      }
      for (let i = 0; i + 1 < corners.length; i++) {
        const [[fromX, fromZ], [toX, toZ]] = [corners[i], corners[i + 1]],
          [x, z] = [(fromX + toX) / 2, (fromZ + toZ) / 2],
          long = Math.hypot(toX - fromX, toZ - fromZ),
          turn = Math.atan2(fromZ - toZ, toX - fromX),
          [cos, sin] = [Math.cos(turn), Math.sin(turn)],
          boards = Math.max(1, Math.round(long / BOARD)),
          each = (long - 0.32) / boards;
        far.box(x, -0.27, z, long + 0.35, 0.12, wide - 0.04, wet, turn);
        for (let j = 0; j < boards; j++) {
          const along = (j + 0.5 - boards / 2) * each,
            mossAt = wide / 2 - 0.23;
          into.wood.add(
            box,
            shaded(wood, own.vary, chance),
            TRS(x + along * cos, -0.145, z - along * sin, each - 0.012, 0.145, wide + 0.04 + 0.06 * chance(), turn),
          );
          if (chance() < own.mossy)
            into.rubble.add(
              cone6,
              moss,
              TRS(x + along * cos + mossAt * sin, 0, z - along * sin + mossAt * cos, 0.22, 0.018, 0.31 + 0.35 * chance(), turn),
            );
        }
        into.wood.box(fromX, -0.042, fromZ, 0.32, 0.061, wide + 0.08, wet, turn); // over the joint of two pieces
        const next = heads[(i + 1) % heads.length],
          here = heads[i];
        if (rail && !here[2] && !(open && i % open === 0))
          stick(into.wood, [here[0], rail, here[1]], [next[0], rail, next[1]], 0.078, wet, cyl6);
        made.push(uprightJoint(own, [x, 0, z], { wide: long, deep: wide }, turn));
      }
    });
    if (own.worn)
      for (const { at, wide: long } of made) trodGround(into, { at, bone: own.bone, up: -0.015, wide: long, deep: wide - 0.07 });
    return {
      pieces: made,
      lamps: heads.filter(([, , lit]) => lit).map(([x, z]) => uprightJoint(own, [x, own.lampHigh - 0.51, z])),
      treads: made.map(joint => ({ ...joint, wide: joint.wide + 2 * LAP })),
      solids: heads.map(([x, z]) => uprightJoint(own, [x, 0, z], { wide: pile + 0.03, deep: pile + 0.03 })),
    };
  },
);
