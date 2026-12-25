/**
 * A wall whose outer face leans back as it goes up: the curtain of a city or a fort, a terrace, the foot of a tower. Its face is laid in courses of
 * their own colors, between ribs of stone that part it into bays, so that its stains break at the joints and it does not look like one slab.
 * Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { batteredWall } from 'roamwright/geometry/towns/battered-parts.js';
 * import { battlement } from 'roamwright/geometry/towns/masonry-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { top, walk } = batteredWall(into, { long: 60, high: 11, deep: 14, leans: 4 });
 * battlement(into, { at: top.at, long: 60 }); // on its outer edge
 * console.log(walk.deep); // metres of walk behind it
 * ```
 *
 * @level part
 * @need a city's or a fort's wall with a sloping face, in bays and courses
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { dim } from '../../math/numbers/color.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf, stoneOf, wallOf } from './stonework-parts.js';

const RETURNS = 12; // blocks up each of its two ends, which follow the slope in steps

/**
 * It runs along x, its foot's middle at the joint and its sloping face to +z. Its joints: `top`, over its outer edge, `walk`, the middle of the
 * level behind that, and `front`, at the foot of the face.
 */
export const batteredWall = placedPart(
  'batteredWall',
  {
    long: [24, 1, 4000, 'm'],
    high: [9, 0.5, 200, 'm'],
    deep: [12, 0.5, 200, 'm'], // at its foot
    leans: [4, 0, 100, 'm'], // how much less deep it is at its head
    sunk: [0.35, 0, 60, 'm'],
    bay: [6, 0.5, 200, 'm'], // from one rib to the next, about: a run is filled evenly
    courses: [
      [
        [0.15, 0.85],
        [0.55, 0.95],
        [1, 1.05],
      ],
    ], // each `[how far up it ends as a share, how bright beside the wall]`, or a color in place of the second
    skin: [0.52, 0.05, 10, 'm'], // how thick the facing is
    rib: [0.48, 0, 10, 'm'], // how wide a rib is, 0 for none; it stands a little out
    ledge: [0.18, 0, 6, 'm'], // how high the band is over a course, 0 for none
    piers: [3, 0, 100, 'bays'], // from one pier at its back to the next, 0 for none
    coping: [0.38, 0, 10, 'm'], // the slab over it, 0 for none
    wall: [null],
    stone: [null], // the ribs, the bands and what is behind the facing
    cope: [null], // the coping; null, the stone's
    vary: [0.05, 0, 1],
    stuff: ['wall'], // the facing's builder
    solid: [true],
  },
  (into, own) => {
    const { long, high, deep, leans, sunk, courses, skin, rib, ledge, piers, coping, vary } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      wall = wallOf(into, own.wall),
      slope = -Math.atan(leans / high),
      rise = Math.hypot(high, leans), // along the slope
      bays = Math.max(1, Math.round(long / own.bay)),
      wide = long / bays,
      behind = deep - leans, // the upright mass
      set = skin * 0.4, // how far the middle of the facing lies behind the slope
      { [own.stuff]: facing, stone: dressed } = into;
    inFrame(into, own, () => {
      const front = deep / 2;
      dressed.box(0, -sunk, -leans / 2, long, high + sunk, behind, stone);
      for (let i = 0; i < bays; i++) {
        const x = (i + 0.5) * wide - long / 2;
        let from = 0;
        for (const [to, told] of courses) {
          const color = told > 4 ? paint(into, told) : dim(wall, told);
          facing.box(
            x,
            high * from,
            front - leans * from - set,
            wide,
            (to - from) * rise + 0.02,
            skin,
            shaded(color, vary, chance),
            0,
            slope,
          );
          if (ledge && to < 1) dressed.box(x, high * to, front - leans * to - set, wide, ledge, skin * 1.37, dim(stone, 1.12), 0, slope);
          from = to;
        }
        if (rib) dressed.box(x - wide / 2, 0, front - set * 0.6, rib, rise, skin * 1.28, dim(stone, 0.97), 0, slope);
        if (piers && i % piers === 0) dressed.box(x, 0, -front, wide * 0.14, high, 0.72, stone);
      }
      // the wedge between the upright mass and the slope is closed at both ends
      if (leans)
        for (const side of [-1, 1])
          for (let i = 0; i < RETURNS; i++) {
            const reach = leans * (1 - i / RETURNS);
            dressed.box(
              side * (long / 2 - 0.13),
              (i * high) / RETURNS,
              front - leans + reach / 2,
              0.27,
              high / RETURNS + 0.01,
              reach,
              stone,
            );
          }
      if (coping)
        dressed.box(
          0,
          high - coping + 0.02,
          -leans / 2 + 0.08,
          long,
          coping,
          behind + skin,
          own.cope === null ? stone : paint(into, own.cope),
        );
    });
    return {
      top: uprightJoint(own, [0, high + 0.02, deep / 2 - leans], { wide: long, deep: behind }),
      walk: uprightJoint(own, [0, high + 0.02, -leans / 2], { wide: long, deep: behind }),
      front: uprightJoint(own, [0, 0, deep / 2], { wide: long, deep: high }),
      solids: solidsOf(own, long, deep),
    };
  },
);
