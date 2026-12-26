/**
 * Ways built into a slope of living ground: a stair that climbs a hillside from corner to corner, each step on the ground under it, and a path cut
 * level across a bank with the walls that hold it. They read the ground they stand on, so they suit a hill as it is and need no terrace first; for
 * a flight between two levels take `stairFlight` (masonry-parts.js). Worker-safe.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { benchedPath, hillStair } from 'roamwright/geometry/towns/slope-parts.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const groundAt = (x, z) => Math.max(0, 9 - Math.hypot(x, z) * 0.4); // metres over the building's own ground
 * const site = houses.site({ ...houses.kitNew(), groundAt }, { seed: 3 });
 * hillStair(site, { onGround: true, points: [[20, 4], [10, 9], [4, 2]], parapet: 0.6 });
 * const round = Array.from({ length: 48 }, (_, i) => [Math.sin(i / 7.64) * 13, Math.cos(i / 7.64) * 13]);
 * benchedPath(site, { onGround: true, points: round, closed: true, gaps: [[12, 7, 4]] });
 * ```
 *
 * @level part
 * @need a stair or a walk up and round a natural hill, a path cut into a hillside with its retaining walls
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { inFrame } from '../builder/assemble.js';
import { groundUnder, placedPart } from '../builder/placed-part.js';
import { TRS } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { paint } from '../builder/stuff.js';
import { shaded, stoneOf } from './stonework-parts.js';

// One flight of a stair: where it begins, how long it is, the way it goes and the way to its left.
function legOf([ax, az], [bx, bz]) {
  const long = Math.hypot(bx - ax, bz - az),
    way = [(bx - ax) / long, (bz - az) / long];
  return { from: [ax, az], long, way, left: [-way[1], way[0]], turn: Math.atan2(-way[1], way[0]) };
}
const along = ({ from, way, left }, far, aside = 0) => [from[0] + way[0] * far + left[0] * aside, from[1] + way[1] * far + left[1] * aside];

/**
 * A stair up a hillside: flights from point to point, each step solid and as high as the ground under it, a landing where two flights meet, and, where
 * `parapet` says how high, a wall on the side that falls away.
 */
export const hillStair = placedPart(
  'hillStair',
  {
    points: [
      [
        [0, 0],
        [0, 10],
      ],
    ], // its foot, its corners and its head, `[aside, ahead]` metres
    wide: [2.5, 0.3, 60, 'm'],
    tread: [0.78, 0.1, 10, 'm'], // how long each step is, about
    rise: [0.16, 0, 4, 'm'], // the steps lie at whole numbers of these, so that some are level with the one before; 0, as the ground runs
    over: [0.12, 0, 4, 'm'], // how far over the ground, about
    sunk: [1.6, 0, 40, 'm'], // how far each goes down under its top
    nosing: [0.12, 0, 2, 'm'], // how long the worn lip at each step's edge is, 0 for none
    landing: [3.4, 0, 60, 'm'], // how broad the one at each corner is, 0 for none
    parapet: [0, 0, 20, 'm'], // how high over the steps, its coping with it; 0 for none
    thick: [0.3, 0.02, 10, 'm'], // the parapet
    piece: [2.3, 0.2, 40, 'm'], // how long each length of it is: they climb with the ground
    coping: [0.1, 0, 4, 'm'],
    out: [0.06, 0, 2, 'm'], // how far that stands out
    stone: [null],
    wallStone: [null], // null, a fifth darker
    vary: [0.06, 0, 1],
    stuff: ['stone'],
  },
  (into, own) => {
    const { points, wide, rise, sunk, nosing, landing, parapet, thick, coping, out, vary } = own,
      chance = mulberry32(own.seed),
      ground = groundUnder(into, own),
      stone = stoneOf(into, own.stone),
      wall = own.wallStone === null ? dim(stone, 0.8) : stoneOf(into, own.wallStone),
      builder = into[own.stuff],
      topAt = (x, z) => (rise ? Math.round(ground(x, z) / rise) * rise : ground(x, z)) + own.over;
    const steps = leg => {
      const count = Math.max(1, Math.round(leg.long / own.tread));
      for (let i = 0; i <= count; i++) {
        const far = (leg.long * i) / count,
          [x, z] = along(leg, far),
          top = topAt(x, z);
        builder.box(x, top - sunk, z, leg.long / count + 0.04, sunk, wide, shaded(stone, vary, chance), leg.turn);
        if (!nosing) continue;
        const [lipX, lipZ] = along(leg, far + (0.38 * leg.long) / count);
        builder.box(lipX, top - 0.03, lipZ, nosing, 0.045, wide, dim(stone, 0.72), leg.turn);
      }
    };
    const guard = leg => {
      const middle = side => ground(...along(leg, leg.long / 2, side * wide)),
        falls = middle(1) < middle(-1) ? 1 : -1,
        aside = falls * (wide / 2 + thick * 0.55),
        many = Math.max(1, Math.round(leg.long / own.piece)),
        high = parapet - coping;
      for (let i = 0; i < many; i++) {
        const heads = [i, i + 1].map(k => topAt(...along(leg, (leg.long * k) / many))),
          run = leg.long / many,
          rake = Math.atan2(heads[1] - heads[0], run),
          length = run / Math.cos(rake) + 0.05,
          [x, z] = along(leg, run * (i + 0.5), aside),
          foot = (heads[0] + heads[1]) / 2,
          lay = (color, from, tall, deep) =>
            builder.add(into.shapes.box, color, TRS(x, foot + from, z, length, tall, deep, leg.turn, 0, rake));
        lay(shaded(wall, vary, chance), -sunk + 0.2, sunk - 0.2 + high, thick);
        if (coping) lay(shaded(stone, vary, chance), high, coping, thick + out * 2);
      }
    };
    inFrame(into, own, () => {
      for (let i = 1; i < points.length; i++) {
        const leg = legOf(points[i - 1], points[i]);
        steps(leg);
        if (parapet) guard(leg);
        if (landing && i > 1)
          builder.box(points[i - 1][0], topAt(...points[i - 1]) - sunk, points[i - 1][1], landing, sunk, landing, stone);
      }
    });
    return {};
  },
);

/**
 * A path cut level across a slope: its bed lies as high as the ground under its middle line, a wall of rough stones holds the bank over it and another
 * its own edge under it, and both step with it. Where something crosses it, `gaps` leave the walls out.
 */
export const benchedPath = placedPart(
  'benchedPath',
  {
    points: [
      [
        [-8, 0],
        [0, 1],
        [8, 0],
      ],
    ], // its middle line, `[aside, ahead]` metres: the closer, the smoother
    closed: [false], // whether the last point is joined to the first
    gaps: [null], // `[x, z, wide]`, each a round piece in which no wall stands
    wide: [1.9, 0.2, 60, 'm'],
    over: [0.1, -4, 10, 'm'], // its bed over the ground at its middle
    thick: [0.34, 0.02, 10, 'm'], // the walls; 0.02, next to none
    tall: [0.12, 0, 20, 'm'], // how far they stand over the path
    turf: [0.24, 0, 10, 'm'], // how high what grows on the ground beside it stands: the wall over the path reaches as high
    sunk: [0.35, 0, 20, 'm'], // how far under the lower side they go
    sand: [0xb8a684],
    stone: [null], // of the wall under the path
    bankStone: [null], // of the one over it; null, a little darker
    vary: [0.09, 0, 1],
    stuff: ['stone'],
    bedStuff: ['cloth'],
  },
  (into, own) => {
    const { points, closed, gaps, wide, thick, vary } = own,
      chance = mulberry32(own.seed),
      ground = groundUnder(into, own),
      stone = stoneOf(into, own.stone),
      bank = own.bankStone === null ? dim(stone, 0.84) : stoneOf(into, own.bankStone),
      sand = paint(into, own.sand),
      count = points.length,
      lengths = closed ? count : count - 1,
      point = i => (closed ? points[((i % count) + count) % count] : points[Math.max(0, Math.min(count - 1, i))]),
      bedAt = i => ground(...point(i)) + own.over,
      // the way to its left at a point, square to the line through its neighbours
      leftOf = i => {
        const [ax, az] = point(i - 1),
          [bx, bz] = point(i + 1),
          long = Math.hypot(bx - ax, bz - az) || 1;
        return [-(bz - az) / long, (bx - ax) / long];
      },
      beside = (i, aside) => {
        const [x, z] = point(i),
          [leftX, leftZ] = leftOf(i);
        return [x + leftX * aside, z + leftZ * aside];
      },
      isOpen = (x, z) => gaps?.some(([gapX, gapZ, across]) => Math.hypot(x - gapX, z - gapZ) < across / 2);
    const layPiece = (color, [[ax, az], [bx, bz]], foot, head) =>
      into[own.stuff].box(
        (ax + bx) / 2,
        foot,
        (az + bz) / 2,
        Math.hypot(bx - ax, bz - az) + 0.04,
        head - foot,
        thick,
        shaded(color, vary, chance),
        Math.atan2(-(bz - az), bx - ax),
      );
    inFrame(into, own, () => {
      sampleSurface(
        into[own.bedStuff],
        lengths,
        2,
        (u, v) => {
          const i = Math.round(u * lengths),
            [x, z] = beside(i, (v - 0.5) * wide);
          return [x, bedAt(i), z];
        },
        () => shaded(sand, 0.2, chance),
        { flip: true },
      );
      for (let i = 0; i < lengths; i++) {
        const [here, next] = [point(i), point(i + 1)];
        if (isOpen((here[0] + next[0]) / 2, (here[1] + next[1]) / 2)) continue;
        const bed = (bedAt(i) + bedAt(i + 1)) / 2;
        for (const side of [-1, 1]) {
          const aside = side * (wide + thick) * 0.5,
            [a, b] = [beside(i, aside), beside(i + 1, aside)],
            [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
            left = leftOf(i),
            turf = ground(x + left[0] * side * 0.4, z + left[1] * side * 0.4) + own.turf,
            foot = Math.min(turf, bed) - own.sunk,
            head = Math.max(turf + 0.06, bed + own.tall);
          layPiece(turf > bed ? bank : stone, [a, b], foot, head);
        }
      }
    });
    return {};
  },
);
