/**
 * What bounds a yard nobody has cared for: a low wall of field stones piled without mortar, and a gate of iron bars under a hoop. Each is a part
 * of a recipe; the wall follows the ground it is piled on. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { barredGate, fieldstoneWall } from 'roamwright/geometry/towns/yard-bound-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * fieldstoneWall(into, { round: 14, open: 3 }); // once round a yard, open to the front
 * barredGate(into, { ahead: 14, wide: 2.8, ajar: 0.7 });
 * ```
 *
 * @level part
 * @need a low wall of piled stones round a yard or beside a lane, or an iron gate in one
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS, stick } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, stoneOf } from './stonework-parts.js';

const PIECE = 4, // metres of wall, about, to each solid that stops a walker
  BEDDED = 0.12, // how far the lowest stones lie in the ground, a share of the wall's height
  HOOP_PIECES = 12,
  IRON = 0x3a3733;

// The line a wall runs along: the points it is told, or a ring open to its front.
function lineOf({ points, round, open }) {
  if (round === null) return points;
  const half = Math.asin(Math.min(1, open / (2 * round))),
    pieces = Math.max(8, Math.ceil((TAU * round) / PIECE));
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = half + ((TAU - 2 * half) * i) / pieces;
    return [Math.sin(angle) * round, Math.cos(angle) * round];
  });
}

/**
 * A low wall of field stones piled without mortar, along a line of points, `[aside, ahead]` metres, or once round. No two stones are alike,
 * and its head is uneven. Its joints: `ends`, on the ground, looking along it and out of it, and `solids`.
 */
export const fieldstoneWall = placedPart(
  'fieldstoneWall',
  {
    points: [
      [
        [-4, 0],
        [4, 0],
      ],
    ],
    round: [null, 1, 400, 'm'], // in their place, a ring so far out from the joint
    open: [0, 0, 60, 'm'], // the breadth of the way in at the ring's front
    high: [1.2, 0.2, 10, 'm'],
    thick: [0.7, 0.1, 10, 'm'],
    size: [0.75, 0.1, 6, 'm'], // how long a stone is, about
    courses: [3, 1, 20],
    fallen: [0, 0, 1], // the share of the stones along its head that have come off it
    stone: [null],
    vary: [0.12, 0, 1],
    stuff: ['rubble'],
    solid: [true],
  },
  (into, own) => {
    const { high, thick, size, courses, fallen, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      under = groundUnder(into, own),
      line = lineOf(own),
      tall = high / courses,
      solids = [],
      ends = [];
    inFrame(into, own, () => {
      for (const [i, [x, z]] of line.slice(1).entries()) {
        const [fromX, fromZ] = line[i],
          length = Math.hypot(x - fromX, z - fromZ),
          [alongX, alongZ] = [(x - fromX) / length, (z - fromZ) / length],
          way = Math.atan2(-alongZ, alongX),
          many = Math.max(1, Math.round(length / size));
        for (let course = 0; course < courses; course++)
          for (let j = 0; j < many; j++) {
            if (course === courses - 1 && chance() < fallen) continue;
            const along = ((j + (course % 2 ? 0.75 : 0.25)) / many) * length,
              aside = (chance() - 0.5) * thick * 0.24,
              [px, pz] = [fromX + alongX * along - alongZ * aside, fromZ + alongZ * along + alongX * aside];
            into[own.stuff].add(
              into.shapes.rock,
              shaded(stone, vary, chance),
              TRS(
                px,
                under(px, pz) + tall * (course + 0.5 - BEDDED) + (chance() - 0.5) * tall * 0.2,
                pz,
                (length / many) * (1.1 + 0.3 * chance()),
                tall * (1.25 + 0.25 * chance()),
                thick * (0.95 - (0.25 * course) / courses + 0.2 * chance()),
                way + (chance() - 0.5) * 0.5,
              ),
            );
          }
        const [midX, midZ] = [(x + fromX) / 2, (z + fromZ) / 2];
        if (own.solid) solids.push(uprightJoint(own, [midX, under(midX, midZ), midZ], { wide: length, deep: thick }, way));
        if (i === 0) ends.push(uprightJoint(own, [fromX, under(fromX, fromZ), fromZ], { wide: thick }, way - Math.PI / 2));
        if (i === line.length - 2) ends.push(uprightJoint(own, [x, under(x, z), z], { wide: thick }, way + Math.PI / 2));
      }
    });
    return { ends, solids };
  },
);

/**
 * A gate of iron bars, its two leaves hung at the ends of its breadth, under a hoop of iron that springs from the posts beside it: without
 * `bars` the hoop alone. Its joint: `head`, under the crown of the hoop, for a lamp or a sign.
 */
export const barredGate = placedPart(
  'barredGate',
  {
    wide: [2.8, 0.3, 40, 'm'],
    high: [2, 0.2, 40, 'm'], // its leaves
    bars: [7, 0, 80], // in each leaf
    thick: [0.028, 0.004, 1, 'm'], // one bar
    rails: [[0.3, 1.7]], // how high its flat rails lie
    ajar: [0, -3.1, 3.1, 'rad'], // how far its leaves stand open to the front; less than 0, to the back
    hoop: [2.35, 0, 60, 'm'], // where its hoop springs from, over the ground; 0 for none
    rise: [0.85, 0.05, 40, 'm'],
    iron: [IRON],
    stuff: ['trim'],
    solid: [false],
  },
  (into, own) => {
    const { wide, high, bars, thick, rails, ajar, hoop, rise } = own,
      half = wide / 2,
      iron = paint(into, own.iron),
      builder = into[own.stuff];
    inFrame(into, own, () => {
      for (const side of [-1, 1]) {
        const on = across => [side * (half - Math.cos(ajar) * across), Math.sin(ajar) * across], // so far from its hinge
          leaf = half - thick;
        for (let i = 0; i < bars; i++) {
          const [x, z] = on((leaf * (i + 0.5)) / bars);
          stick(builder, [x, 0.04, z], [x, high * (1 - 0.1 * (1 - (i + 0.5) / bars)), z], thick / 2, iron); // rising a little to the middle
        }
        const [x, z] = on(leaf / 2);
        if (bars) for (const up of rails) builder.box(x, up, z, leaf, thick * 1.8, thick * 1.1, iron, side * ajar);
      }
      if (!hoop) return;
      const point = i => [-Math.cos((i / HOOP_PIECES) * Math.PI) * half, hoop + Math.sin((i / HOOP_PIECES) * Math.PI) * rise, 0];
      for (let i = 0; i < HOOP_PIECES; i++) stick(builder, point(i), point(i + 1), thick, iron);
    });
    return {
      head: uprightJoint(own, [0, hoop ? hoop + rise - thick : high, 0]),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep: 0.2 })] : [],
    };
  },
);
