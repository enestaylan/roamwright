/**
 * The wall round a round court, a ring or an arena, bent to its circle: pieces of dressed stone with a plinth, courses that stand out from its face,
 * a cornice, a coping and pilasters between its bays. Its joint is the court's middle, the middle of its arc is to the front, and each stretch between
 * two gates is one of it, turned. It is built into a house's site (`houseKit.site`). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { ironRing } from 'roamwright/geometry/shapes/chain-links.js';
 * import { roundWall } from 'roamwright/geometry/towns/round-wall-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { bays } = roundWall(into, { round: 20, arc: 5.6, turn: Math.PI, high: 6 }); // open to the front
 * for (const { at } of bays) ironRing(into, { at, up: 1.2, ahead: 0.1 }); // on its inner face, looking to the middle
 * ```
 *
 * @level part
 * @need the wall round a round court or an arena, with bays and pilasters
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const IN = 0.14, // metres a course goes into the wall behind it
  FACE = 0.012; // and how far before the wall what lies on it is laid

/**
 * The wall. Its joints: `bays`, the middle of each bay at the foot of the inner face, looking to the court's middle, `wide` between its pilasters and
 * `round`, the circle its face is bent to, for paintings (`paintedPanels`), rings and doors; and `solids`, one behind each bay.
 */
export const roundWall = placedPart(
  'roundWall',
  {
    round: [20, 1, 1000, 'm'], // from the middle to its inner face
    arc: [Math.PI, 0.02, 6.2832, 'rad'], // how much of the circle it takes, half of it to either side of the front
    high: [6, 0.2, 200, 'm'],
    thick: [1.4, 0.05, 60, 'm'],
    sunk: [0.5, 0, 60, 'm'],
    bay: [7, 0.3, 400, 'm'], // from one pilaster to the next, about: the arc is filled evenly
    piece: [2, 0.1, 60, 'm'], // the longest flat piece of it
    plinth: [0.6, 0, 40, 'm'], // how high, 0 for none
    plinthOut: [0.2, 0, 10, 'm'], // how far it stands out into the court
    courses: [null], // what else does: a list of `[how far up, how high, how far out, how light beside the wall]`
    cornice: [0.6, 0, 20, 'm'], // how high, in two steps under its coping, 0 for none
    corniceOut: [0.26, 0, 10, 'm'],
    coping: [0.24, 0, 10, 'm'], // how high the slab along its top, 0 for none
    copingOut: [0.15, 0, 10, 'm'],
    pilaster: [0.9, 0, 40, 'm'], // how broad, 0 for none
    pilasterOut: [0.28, 0.01, 10, 'm'],
    ends: [false], // whether one stands at either end too
    stone: [null],
    vary: [0.05, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { round, arc, high, thick, sunk, plinth, plinthOut, cornice, corniceOut, coping, copingOut, pilaster, pilasterOut } = own,
      builder = into[own.stuff],
      stone = stoneOf(into, own.stone),
      chance = mulberry32(own.seed),
      tone = light => shaded(stone, own.vary, chance).map(channel => channel * light),
      bays = Math.max(1, Math.round((arc * round) / own.bay)),
      step = arc / bays,
      pieces = Math.max(1, Math.ceil((step * round) / own.piece)),
      each = step / pieces,
      // a block of the wall at an angle from the front, so far out, its foot at `up`
      block = (angle, out, up, long, tall, deep, color) =>
        builder.box(Math.sin(angle) * out, up, Math.cos(angle) * out, long, tall, deep, color, angle),
      // one that stands out into the court by `out`
      proud = (angle, up, long, tall, out, color) => block(angle, round + (IN - out) / 2, up, long, tall, out + IN, color),
      courses = [
        ...(plinth ? [[-sunk, plinth + sunk, plinthOut, 0.86]] : []),
        ...(own.courses ?? []),
        ...(cornice
          ? [
              [high - cornice, cornice * 0.43, corniceOut * 0.3, 1.02],
              [high - cornice * 0.57, cornice * 0.57, corniceOut, 1.08],
            ]
          : []),
      ];
    inFrame(into, own, () => {
      for (let i = 0; i < bays * pieces; i++) {
        const angle = (i + 0.5) * each - arc / 2,
          long = out => 2 * out * Math.tan(each / 2) + 0.01;
        block(angle, round + thick / 2, -sunk, long(round + thick), high + sunk, thick, tone(1));
        for (const [up, tall, out, light = 1.06] of courses) proud(angle, up, long(round), tall, out, tone(light));
        if (coping) block(angle, round + thick / 2, high, long(round + thick + copingOut), coping, thick + copingOut * 2, tone(0.94));
      }
      if (!pilaster) return;
      const head = Math.min(0.4, high * 0.08);
      for (let i = own.ends ? 0 : 1; i < bays + (own.ends ? 1 : 0); i++) {
        const angle = i * step - arc / 2;
        proud(angle, -sunk, pilaster + 0.24, sunk + plinth + 0.2, pilasterOut + 0.12, tone(0.9));
        proud(angle, plinth, pilaster, high - cornice - plinth, pilasterOut, tone(1));
        proud(angle, high - cornice - head, pilaster + 0.26, head, pilasterOut + 0.14, tone(1.08));
      }
    });
    const middles = Array.from({ length: bays }, (_, i) => (i + 0.5) * step - arc / 2),
      on = (angle, out, more, turn) => uprightJoint(own, [Math.sin(angle) * out, 0, Math.cos(angle) * out], more, turn);
    return {
      bays: middles.map(angle =>
        on(angle, round - FACE, { wide: 2 * round * Math.sin(step / 2) - pilaster, deep: high, round: round - FACE }, angle + Math.PI),
      ),
      solids: own.solid
        ? middles.map(angle => on(angle, round + thick / 2, { wide: 2 * round * Math.sin(step / 2), deep: thick + pilasterOut * 2 }, angle))
        : [],
    };
  },
);
