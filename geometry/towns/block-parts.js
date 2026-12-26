/**
 * Single stones: blocks stacked in courses, the stones that show in a wall's face or bond its corners, the jagged head of a tower that has come
 * down, what lies at its foot, and the stones thrown down before a wall in the water. They stand on or beside the walls of stonework-parts.js. Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { brokenCrown, riprap, rubbleHeap } from 'roamwright/geometry/towns/block-parts.js';
 * import { drumMass } from 'roamwright/geometry/towns/stonework-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { top } = drumMass(into, { wide: 5, high: 6 }); // a broken round tower
 * brokenCrown(into, { at: top.at, fits: top });
 * rubbleHeap(into, { ahead: 4, wide: 3 });
 * riprap(into, { ahead: 12, long: 30 }); // along a breakwater
 * ```
 *
 * @level part
 * @need stacked blocks, a ruined tower's broken head, corner stones, a heap of rubble, riprap before a breakwater
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { uprightJoint } from './house-parts.js';
import { shaded, solidsOf, stoneOf } from './stonework-parts.js';

/**
 * Dressed blocks in rows on one another, a mason's stock, a broken pier or a row of upstands: each course holds `fewer` than the one under it,
 * and no two are quite of one tone or lie quite true. Its joint: `top`.
 */
export const blockStack = placedPart(
  'blockStack',
  {
    count: [4, 1, 400], // in its lowest course
    courses: [3, 1, 100],
    fewer: [1, 0, 20], // blocks less in each course
    wide: [1.04, 0.05, 20, 'm'], // one block
    high: [0.47, 0.03, 10, 'm'],
    deep: [1.13, 0.05, 20, 'm'],
    shorter: [0, 0, 10, 'm'], // how much less wide each block of a course is than those under it
    ragged: [0, 0, 20, 'm'], // how much higher a block of the topmost course may stand
    joint: [0.01, 0, 4, 'm'],
    bond: [0, 0, 1, 'of a block'], // how far every other course is shifted, as bricks are laid
    twist: [0.03, 0, 1, 'rad'], // how far one may lie askew
    missing: [0, 0, 1], // the share that is gone
    sunk: [0, 0, 20, 'm'],
    stone: [null],
    vary: [0.12, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { count, courses, fewer, high, deep, shorter, ragged, joint, bond, twist, sunk } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone);
    inFrame(into, own, () => {
      for (let course = 0; course < courses; course++) {
        const wide = own.wide - course * shorter,
          many = Math.max(1, count - course * fewer),
          under = course ? 0 : sunk;
        for (let i = 0; i < many; i++) {
          const gone = chance() < own.missing,
            tall = high + (course === courses - 1 ? ragged * chance() : 0),
            askew = (chance() - 0.5) * 2 * twist,
            color = shaded(stone, own.vary, chance);
          if (!gone)
            into[own.stuff].box(
              (i - (many - 1) / 2 + (course % 2) * bond) * (wide + joint),
              course * high - under,
              0,
              wide,
              tall + under,
              deep,
              color,
              askew,
            );
        }
      }
    });
    const across = count * (own.wide + joint),
      inTop = Math.max(1, count - (courses - 1) * fewer);
    return {
      top: uprightJoint(own, [0, courses * high, 0], { wide: inTop * (own.wide - (courses - 1) * shorter + joint), deep }),
      solids: solidsOf(own, across, deep),
    };
  },
);

/**
 * The broken head of a round tower, its wall gone to different heights: it stands on a drum's `top`, highest in `peaks` places round it and worn down
 * between them.
 */
export const brokenCrown = placedPart(
  'brokenCrown',
  {
    wide: [null, 1, 400, 'm'], // across, from outside to outside; null, a little over what it stands on
    count: [16, 5, 200], // the pieces of wall round it
    deep: [0.76, 0.05, 20, 'm'], // how thick the wall is
    least: [0.26, 0.02, 20, 'm'], // how high the lowest pieces stand, and the highest
    most: [2.4, 0.02, 100, 'm'],
    peaks: [2, 0, 20],
    ragged: [0.3, 0, 1], // the share of that height that is chance
    stone: [null],
    vary: [0.17, 0, 1],
    stuff: ['wall'],
  },
  (into, own) => {
    const { count, deep, least, most, peaks, ragged } = own,
      radius = (own.wide ?? (own.fits?.wide ?? 5) + 0.14) / 2,
      long = 2 * radius * Math.tan(Math.PI / count) + deep * 0.12, // they meet, and lap a little
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone);
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2,
          wave = peaks ? 0.5 + 0.5 * Math.sin(angle * peaks) : 1,
          share = wave * (1 - ragged) + chance() * ragged,
          out = radius - deep / 2;
        into[own.stuff].box(
          Math.sin(angle) * out,
          0,
          Math.cos(angle) * out,
          long,
          least + (most - least) * share,
          deep,
          shaded(stone, own.vary, chance),
          angle,
        );
      }
    });
    return { rim: uprightJoint(own, [0, least, 0], { wide: radius * 2, deep: radius * 2, round: true }) };
  },
);

/** Stones that show in a wall's face, or bond its corner: `share` of `rows` by `count` places, each of its own size. It lies on a wall's front. */
export const faceStones = placedPart(
  'faceStones',
  {
    wide: [null, 0.2, 400, 'm'], // the wall's
    high: [null, 0.2, 400, 'm'],
    count: [4, 1, 200], // across
    rows: [6, 1, 200],
    share: [0.6, 0, 1],
    size: [0.95, 0.05, 10, 'm'],
    tall: [0.36, 0.05, 10, 'm'],
    out: [0.07, 0, 5, 'm'],
    stone: [null],
    vary: [0.17, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { count, rows, size, tall, out } = own,
      wide = own.wide ?? own.fits?.wide ?? 4,
      high = own.high ?? own.fits?.deep ?? 4,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone);
    inFrame(into, own, () => {
      for (let row = 0; row < rows; row++)
        for (let i = 0; i < count; i++) {
          const laid = chance() < own.share,
            across = size * (0.65 + 0.7 * chance()),
            x = ((i + 0.2 + 0.6 * chance()) / count - 0.5) * (wide - across),
            color = shaded(stone, own.vary, chance);
          if (laid)
            into[own.stuff].add(
              into.shapes.boxF,
              color,
              TRS(x, ((row + 0.3 * chance()) / rows) * high, out * (0.6 + 0.4 * chance()) - 0.1, across, tall, 0.2),
            );
        }
    });
    return {};
  },
);

/** Long and short stones by turns up the corners of a wall, bonding it to the next. It lies on a wall's front, at both ends or at one. */
export const cornerStones = placedPart(
  'cornerStones',
  {
    wide: [null, 0.2, 400, 'm'], // the wall's
    high: [null, 0.2, 400, 'm'],
    rows: [6, 1, 200],
    long: [1.61, 0.05, 20, 'm'],
    short: [1.07, 0.05, 20, 'm'],
    tall: [null, 0.03, 20, 'm'], // null, so high that they fill it
    out: [0.07, 0, 5, 'm'], // how far out of the wall they stand
    ends: ['both'], // or `right` or `left`: one of each corner, where every face of a tower has them
    stone: [null],
    vary: [0.17, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { rows, out, ends } = own,
      wide = own.wide ?? own.fits?.wide ?? 4,
      high = own.high ?? own.fits?.deep ?? 4,
      tall = own.tall ?? high / rows - 0.01,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      sides = { both: [-1, 1], left: [-1], right: [1] }[ends];
    if (!sides) throw new Error(`cornerStones stand at both ends, right or left, not "${ends}"`);
    inFrame(into, own, () => {
      for (let row = 0; row < rows; row++)
        for (const side of sides) {
          const across = row % 2 ? own.long : own.short;
          into[own.stuff].box(
            side * (wide / 2 + out - across / 2),
            (row * high) / rows,
            out - 0.21,
            across,
            tall,
            0.42,
            shaded(stone, own.vary, chance),
          );
        }
    });
    return {};
  },
);

/**
 * Broken stone lying in a heap: `count` stones within `wide`, the larger ones towards its middle. Where a wall has come down some of them are
 * squared `blocks` yet, and they lie on a mound of their own dust that is `rise` high.
 */
export const rubbleHeap = placedPart(
  'rubbleHeap',
  {
    wide: [4, 0.1, 400, 'm'],
    deep: [null, 0.1, 400, 'm'], // null, as `wide`
    count: [17, 1, 2000],
    size: [0.9, 0.03, 30, 'm'], // the largest
    sunk: [0.13, 0, 10, 'm'], // how deep each lies in the ground: less for chips on a floor
    core: [0, 0, 1], // how much of its breadth one low mass fills, with the others on it; 0 for none
    blocks: [0, 0, 1], // the share of them that are squared
    rise: [0, 0, 60, 'm'], // how high the mound is that they lie on, 0 for none
    even: [false], // all over the oblong and as thick at its edge as in its middle, as sherds on a flat roof or chips on a floor
    bed: [null], // its color; null, the stones'; false where something else draws the mound and these only lie on it
    bedStuff: [null], // the kit's builder it goes into; null, the stones'
    stone: [null],
    vary: [0.28, 0, 1],
    stuff: ['rubble'],
    solid: [true],
  },
  (into, own) => {
    const { wide, count, size, core, blocks, rise } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      { rock } = into.shapes,
      swell = off => rise * (1 - off * off) ** 1.35;
    inFrame(into, own, () => {
      if (rise && own.bed !== false)
        sampleSurface(
          into[own.bedStuff ?? own.stuff],
          20,
          5,
          (u, v) => {
            const angle = -u * Math.PI * 2,
              off = Math.max(0.01, 1 - v), // a hole of a hand's breadth under the stones, as a point has no way to face
              ragged = 1 + 0.07 * Math.sin(angle * 3 + own.seed) + 0.05 * Math.sin(angle * 7 + own.seed * 2);
            return [
              (Math.sin(angle) * off * ragged * wide) / 2,
              swell(off) - (v ? 0.05 : 0.3),
              (Math.cos(angle) * off * ragged * deep) / 2,
            ];
          },
          own.bed === null ? stone : paint(into, own.bed),
        );
      if (core) into[own.stuff].add(rock, stone, TRS(0, -0.29, 0, wide * core, wide * core * 0.39, deep * core, chance() * 6));
      for (let i = 0; i < count; i++) {
        const angle = chance() * Math.PI * 2,
          off = own.even ? 1 : chance(),
          [x, z] = own.even ? [chance() - 0.5, chance() - 0.5] : [(Math.sin(angle) * off) / 2, (Math.cos(angle) * off) / 2],
          across = size * (0.35 + 0.65 * chance()),
          squared = blocks > 0 && chance() < blocks,
          up = swell(off) - own.sunk,
          tall = size * (0.27 + 0.75 * (1 - off)) * (squared ? 0.7 : 1),
          color = shaded(stone, own.vary, chance);
        into[own.stuff].add(
          squared ? into.shapes.box : rock,
          color,
          TRS(x * wide, up, z * deep, across, tall, across * (0.6 + 0.5 * chance()), angle, squared ? (chance() - 0.5) * 0.8 : 0),
        );
      }
    });
    return { solids: solidsOf(own, wide * 0.6, deep * 0.55) };
  },
);

/**
 * A bank of great stones thrown down before a wall to break the waves: a breakwater's, a lighthouse's, a bridge pier's. It begins at the joint, runs
 * along x and slopes from `high` down to nothing `out` ahead, the stones lying over one another as they came to rest.
 */
export const riprap = placedPart(
  'riprap',
  {
    long: [12, 0.5, 2000, 'm'],
    out: [3, 0.1, 100, 'm'],
    high: [2.4, 0, 60, 'm'],
    size: [2, 0.1, 20, 'm'], // the largest stone's breadth
    close: [1, 0.1, 4], // how many lie there, a share of what covers the slope once
    sunk: [0.35, 0, 1], // how much of each lies under the slope
    stone: [null],
    vary: [0.2, 0, 1],
    stuff: ['rubble'],
  },
  (into, own) => {
    const { long, out, high, size, close, sunk } = own,
      chance = mulberry32(own.seed),
      stone = stoneOf(into, own.stone),
      count = Math.max(1, Math.round((close * long * Math.hypot(out, high)) / (0.5 * size * size)));
    inFrame(into, own, () => {
      for (let i = 0; i < count; i++) {
        const along = ((i + chance()) / count - 0.5) * long,
          down = (i * 0.618034 + 0.25 * chance()) % 1, // even over the slope, and in no rows
          across = size * (0.55 + 0.45 * chance()),
          tall = across * (0.6 + 0.3 * chance());
        into[own.stuff].add(
          into.shapes.rock,
          shaded(stone, own.vary, chance),
          TRS(
            along,
            high * (1 - down) - tall * sunk,
            out * down,
            across,
            tall,
            across * (0.7 + 0.3 * chance()),
            chance() * Math.PI * 2,
            (chance() - 0.5) * 0.7,
            (chance() - 0.5) * 0.7,
          ),
        );
      }
    });
    return {};
  },
);
