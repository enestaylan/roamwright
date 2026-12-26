/**
 * A wall whose outer face leans back as it goes up: the curtain of a city or a fort, a terrace, the foot of a tower. Its face is laid in courses of
 * their own colors, between ribs of stone that part it into bays, so that its stains break at the joints and it does not look like one slab.
 * And a platform whose four sides slope: the revetments a palace stands on, a hill raised by hand. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { batteredPlatform, batteredWall } from 'roamwright/geometry/towns/battered-parts.js';
 * import { battlement } from 'roamwright/geometry/towns/masonry-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 3 });
 * const { top, walk } = batteredWall(into, { long: 60, high: 11, deep: 14, leans: 4 });
 * battlement(into, { at: top.at, long: 60 }); // on its outer edge
 * console.log(walk.deep); // metres of walk behind it
 *
 * const hill = batteredPlatform(into, { ahead: 60, wide: 40, deep: 30, high: 4, way: [0, 6] }); // a stair may come up its front
 * console.log(hill.top.wide); // what is built on it stands there
 * ```
 *
 * @level part
 * @need a city's or a fort's wall with a sloping face, in bays and courses; a platform or a hill raised by hand, its sides sloping
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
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

/**
 * The four slopes round an upright mass, meeting at its corners: a wedge along each side and a point at each corner, half of each in the mass.
 *
 * @param {object} builder Where they go, its frame set.
 * @param {object} shapes The unit shapes.
 * @param {number[]} color Linear.
 * @param {{ wide: number, deep: number, from: number, high: number, out: number, gap?: number }} o Metres: the mass, where the slopes begin, how high
 *   they go, how far out their foot lies, and how wide a gap is left in the middle of the front.
 */
export function slopedSides(builder, shapes, color, { wide, deep, from, high, out, gap = 0 }) {
  const across = out * 2,
    quarter = Math.PI / 2;
  for (const side of [-1, 1]) {
    builder.add(shapes.prism, color, TRS(side * (wide / 2), from, 0, across, high, deep, 0));
    if (side < 0 || !gap) builder.add(shapes.prism, color, TRS(0, from, side * (deep / 2), across, high, wide, quarter));
    else
      for (const half of [-1, 1])
        builder.add(shapes.prism, color, TRS((half * (wide / 2 + gap / 2)) / 2, from, deep / 2, across, high, wide / 2 - gap / 2, quarter));
    for (const end of [-1, 1]) builder.add(shapes.pyr, color, TRS(side * (wide / 2), from, end * (deep / 2), across, high, across, 0));
  }
}

// How far under its joint a mass goes on to reach the lowest ground its foot stands on, half a metre into it.
function reachesDown(into, { at }, wide, deep) {
  if (!into.groundAt) return 0.5;
  const e = at.elements,
    under = [-1, 1].flatMap(side =>
      [-1, 1].map(end => {
        const x = (side * wide) / 2,
          z = (end * deep) / 2;
        return into.groundAt(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]);
      }),
    );
  return Math.max(0.5, e[13] - Math.min(...under) + 0.5);
}

/**
 * A platform whose four sides slope out to its foot: revetments under a palace, a hill raised by hand, a glacis. `wide` and `deep` are its top's.
 * Nobody climbs its sides; its top may be `walked`, and `way` leaves the stop out of its front where a stair or a ramp comes up. Its joints: `top`,
 * and `front`, at the foot of its front's middle.
 */
export const batteredPlatform = placedPart(
  'batteredPlatform',
  {
    wide: [30, 0.5, 2000, 'm'],
    deep: [24, 0.5, 2000, 'm'],
    high: [4, 0, 200, 'm'],
    sunk: [null, 0, 200, 'm'], // null, down to the lowest ground under its foot, where the site knows it
    leans: [0.5, 0, 10, 'm out for each down'],
    coping: [0, 0, 10, 'm'], // how high the ledge round its top is, 0 for none
    out: [0.7, 0, 10, 'm'], // how far that stands out
    way: [null], // `[aside, wide]`, metres: where one comes up its front
    wall: [null],
    cope: [null], // the ledge's color; null, a little lighter than the wall
    stuff: ['wall'],
    solid: [true],
    walked: [true],
  },
  (into, own) => {
    const { wide, deep, high, leans, coping, out, way } = own,
      guess = reachesDown(into, own, wide + 2 * leans * high, deep + 2 * leans * high),
      sunk = own.sunk ?? guess,
      run = leans * (high + sunk),
      wall = wallOf(into, own.wall),
      builder = into[own.stuff];
    inFrame(into, own, () => {
      builder.box(0, -sunk, 0, wide, high + sunk, deep, wall);
      // a hair under its top, so that slope and top do not lie in one plane along the edge
      if (run) slopedSides(builder, into.shapes, dim(wall, 0.96), { wide, deep, from: -sunk, high: (high + sunk) * 0.995, out: run });
      if (coping) {
        const color = own.cope === null ? dim(wall, 1.06) : paint(into, own.cope);
        builder.box(0, high - coping, 0, wide + out * 2, coping, deep + out * 2, color);
      }
    });
    const broad = Math.max(run, 0.4), // what stops a walker at each side
      block = (x, z, across, along) => uprightJoint(own, [x, 0, z], { wide: across, deep: along }),
      front = deep / 2 + broad / 2,
      half = wide / 2 + broad,
      stops = [
        block(0, -front, 2 * half, broad),
        block(wide / 2 + broad / 2, 0, broad, deep),
        block(-wide / 2 - broad / 2, 0, broad, deep),
      ],
      [aside, clear] = way ?? [0, 0];
    for (const [from, to] of [
      [-half, aside - clear / 2],
      [aside + clear / 2, half],
    ])
      if (to > from) stops.push(block((from + to) / 2, front, to - from, broad));
    return {
      top: uprightJoint(own, [0, high, 0], { wide, deep, wall }),
      front: uprightJoint(own, [0, 0, deep / 2 + leans * high], { wide, deep: high }),
      solids: own.solid ? stops : [],
      treads: own.walked ? [uprightJoint(own, [0, high, 0], { wide, deep })] : [],
    };
  },
);
