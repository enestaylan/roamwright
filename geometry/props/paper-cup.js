/**
 * A paper cup for a hot drink as a counter hands it out: the cup, a sleeve of card about it, and a lid with a raised rim and a hole to drink through. Each is a part of
 * its own and takes its own words; `cupHeld` says where and how thick a hand finds it, for any figure that is to carry one (rendering/people/held-in-hand.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cupHeld } from 'roamwright/geometry/props/paper-cup.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * const into = new GeometryBuilder();
 * buildThing(into, 'paperCup', { high: 0.14, sleeve: { color: 0x2f5a46 }, lid: { color: 0xeceae4 } }); // a tall one in a green sleeve
 * buildThing(into, 'paperCup', { sleeve: null, lid: null }); // a plain one, open
 * const cups = into.build();
 * const { round, up } = cupHeld({ high: 0.14 }); // a hand closes to this half thickness, so far over the foot
 * ```
 *
 * @level part
 * @need a coffee to carry away: a cup, its sleeve and its lid, and how a hand holds them
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { sidesFor } from '../meshes/round-sides.js';
import { turned, turnedAt } from './turned.js';
import { vessel, vesselJoints } from './vessel-parts.js';

const PAPER = 0xefebe2,
  CARD = 0xa87c4f,
  LID = 0x2a2624,
  FOOT = 0.7, // how wide the foot is beside the rim
  SLEEVE = { from: 0.24, to: 0.76, thick: 0.0014 }, // where on the cup it sits, shares of its height; metres
  RISES = 0.014, // metres the lid stands over the rim
  HELD = 0.5; // how far up it a hand goes round it

const BEAKER = [
  [FOOT, 0],
  [1, 1],
];
const radiusUp = (wide, share) => (wide / 2) * (FOOT + (1 - FOOT) * share);

/** A sleeve of card about a cup, which narrows as the cup does. Joints: those of a vessel. */
export const cupSleeve = definePart(
  'cupSleeve',
  {
    wide: [0.088, 0.02, 0.4, 'm'], // the cup's rim,
    high: [0.115, 0.03, 0.6, 'm'], //   and the cup's height
    from: [SLEEVE.from, 0, 1], // where on it the sleeve begins and ends, shares of that
    to: [SLEEVE.to, 0, 1],
    thick: [SLEEVE.thick, 0.0003, 0.02, 'm'],
    color: [CARD],
  },
  (into, own) => {
    const { wide, high, from, to, thick, color, detail } = own,
      [low, top] = [radiusUp(wide, from), radiusUp(wide, to)],
      profile = [
        [low, from * high, 0.7],
        [low + thick, from * high, 0.86],
        [low + thick, from * high],
        [top + thick, to * high],
        [top + thick, to * high, 0.9],
        [top, to * high, 0.8],
      ];
    within(into, 'cloth', own, builder => turned(builder, profile, { sides: sidesFor(wide / 2, detail) }, C(color)));
    return vesselJoints(own, [[low + thick, from * high], [top + thick, to * high]], thick); // prettier-ignore
  },
);

/** A lid pressed over a cup's rim: its edge, the raised ring one drinks from, the sunk middle, and the hole. Joints: those of a vessel. */
export const cupLid = definePart(
  'cupLid',
  {
    wide: [0.092, 0.02, 0.4, 'm'],
    high: [RISES, 0.004, 0.1, 'm'],
    hole: [0.0045, 0, 0.03, 'm'], // half the breadth of the hole one drinks through, before; 0 for none
    color: [LID],
  },
  (into, own) => {
    const { wide, high, hole, color, detail } = own,
      out = wide / 2,
      profile = [
        [out * 0.97, -0.3 * high],
        [out, -0.25 * high],
        [out, 0.12 * high],
        [out * 0.93, 0.2 * high],
        [out * 0.89, 0.9 * high],
        [out * 0.85, high],
        [out * 0.78, 0.94 * high],
        [out * 0.74, 0.4 * high, 0.86],
        [0, 0.36 * high, 0.92],
      ],
      sides = sidesFor(out, detail);
    within(into, 'cloth', own, builder => {
      turned(builder, detail ? profile.filter((_, i) => i !== 1 && i !== 6) : profile, { sides }, C(color));
      if (hole && detail < 1)
        turnedAt(builder, [0, high * 0.985, out * 0.835], [[hole, 0, 0.12], [0, 0.0004, 0.1]], { sides: 8, flat: 0.55 }, C(color)); // prettier-ignore
    });
    return vesselJoints(own, [[out, -0.3 * high], [out * 0.85, high]], 0.001); // prettier-ignore
  },
);

/** The kind `paperCup`, a row of thing-kinds.js. */
export const PAPER_CUP = {
  title: 'Paper cup with its sleeve and lid',
  usual: { wide: 0.088, high: 0.115 },
  recipe: {
    cup: { part: vessel, outline: BEAKER, thick: 0.002, wear: 0, closed: true, color: PAPER },
    sleeve: { part: cupSleeve },
    lid: { part: cupLid, on: 'cup.rim', wide: null, high: RISES },
  },
};

/**
 * Where a hand takes such a cup.
 *
 * @param {{ wide?: number, high?: number, sleeve?: null | { thick?: number }, lid?: null | { high?: number } }} [words] As `buildThing` was told.
 * @returns {{ round: number, up: number, rim: number[] }} Half its thickness there, how far over its foot that is, and from there how far up and how far out the edge is that one
 *   drinks from, metres.
 */
export function cupHeld({ wide = PAPER_CUP.usual.wide, high = PAPER_CUP.usual.high, sleeve, lid } = {}) {
  const rises = lid === null ? 0 : (lid?.high ?? RISES);
  return {
    round: radiusUp(wide, HELD) + (sleeve === null ? 0 : (sleeve?.thick ?? SLEEVE.thick)),
    up: high * HELD,
    rim: [high * (1 - HELD) + rises, (wide / 2) * (rises ? 0.89 : 1)],
  };
}
