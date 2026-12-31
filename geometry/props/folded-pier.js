/**
 * A pier clad in panels set in folds: its plan runs in and out along its front and its back, and its courses of panels stand a little off a dark core,
 * so that every joint is a line of shadow.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { foldedPier } from 'roamwright/geometry/props/folded-pier.js';
 *
 * const into = new GeometryBuilder();
 * foldedPier(into, { wide: 2, deep: 0.8, high: 9, folds: 4 }); // timber, in a hall of prayer or of music
 * foldedPier(into, { wide: 2.2, deep: 1.4, folds: 1, fold: 0.5, flatBack: true }); // a broad return against a wall
 * foldedPier(into, { wide: 1.2, deep: 0.5, high: 3.4, folds: 3, course: 0, of: 'iron', color: 0x8b8e91 }); // sheets as high as the storey
 * foldedPier(into, { wide: 1.6, deep: 0.7, high: 7, folds: 3, spreads: 0.4, of: 'stone', color: 0xd8ccb4 }); // broader at its head
 * ```
 *
 * @level part
 * @need a pier or a column clad in folded panels, for a hall
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';

const SINK = 0.02; // metres the core lies behind the panels

/** Its foot at the joint, its broad side to +z. Joints: `top`; `front` and `back`, the middle of each broad side at a hand's height. */
export const foldedPier = definePart(
  'foldedPier',
  {
    wide: [1.8, 0.2, 20, 'm'],
    deep: [0.8, 0.1, 10, 'm'], // from the outermost fold before to the one behind
    high: [6, 0.3, 60, 'm'],
    folds: [4, 1, 24], // ridges along its breadth
    fold: [0.16, 0, 2, 'm'], // from a ridge to the valley beside it
    flatBack: [false], // a continuous flat back against a wall
    spreads: [0, -0.8, 3], // the share by which it is broader and deeper at its head than at its foot
    course: [1.2, 0, 12, 'm'], // the height of a panel; 0 for one from foot to head
    gap: [0.012, 0.002, 0.1, 'm'], // the joint between two panels
    plinth: [0.12, 0, 2, 'm'], // the plain foot under the panels
    varied: [0.12, 0, 0.6], // how far one panel's tone may be from another's
    of: ['wood'],
    color: [0xa87442],
    core: [0x2a2522],
  },
  (into, own) => {
    const { wide, deep, high, folds, spreads, course, gap, plinth, varied, of, color, core, seed, detail } = own,
      fold = Math.min(own.fold, deep * 0.45),
      chance = mulberry32(seed),
      // the front from left to right, valley and ridge by turns, then the back the other way
      front = Array.from({ length: folds * 2 + 1 }, (_, i) => [-wide / 2 + (i * wide) / (folds * 2), deep / 2 - (i % 2 ? 0 : fold)]),
      back = front.map(([x, z]) => [x, own.flatBack ? -deep / 2 : -z]),
      outline = [...front, ...back.toReversed()],
      grownAt = y => 1 + (spreads * Math.max(0, y - plinth)) / Math.max(0.01, high - plinth),
      write = (stuff, tint, draw) =>
        within(into, stuff, own, builder => {
          const [corners, triangles] = [[], []];
          draw((points, normal, tone) => {
            const at = corners.length;
            for (const point of points) corners.push([...point, ...normal, tone]);
            for (let i = 1; i < points.length - 1; i++) triangles.push(at, at + i, at + i + 1);
          });
          writeShared(builder, corners, triangles, C(tint));
        }),
      // one side of the outline between two heights, `off` metres out of the core and `in` metres in from the side's two ends
      sideOf = ([ax, az], [bx, bz], low, top, inset, sunk) => {
        const long = Math.hypot(bx - ax, bz - az),
          [wx, wz] = [(bx - ax) / long, (bz - az) / long],
          [nx, nz] = [-wz, wx],
          at = (x, z, way, y) => {
            const grown = grownAt(y);
            return [(x + wx * inset * way) * grown - nx * sunk, y, (z + wz * inset * way) * grown - nz * sunk];
          },
          leans = (-spreads / Math.max(0.01, high - plinth)) * (ax * nx + az * nz),
          size = Math.hypot(1, leans);
        return [[at(ax, az, 1, low), at(bx, bz, -1, low), at(bx, bz, -1, top), at(ax, az, 1, top)], [nx / size, leans / size, nz / size]]; // prettier-ignore
      },
      sides = outline.map((from, i) => [from, outline[(i + 1) % outline.length]]),
      courses = course && detail < 2 ? Math.max(1, Math.round((high - plinth) / course)) : 1,
      each = (high - plinth) / courses;
    write(of, color, put => {
      for (const [from, to] of sides)
        for (let i = 0; i < courses; i++) {
          const low = plinth + i * each;
          put(
            ...sideOf(from, to, low + (detail ? 0 : gap / 2), low + each - (detail ? 0 : gap / 2), detail ? 0 : gap / 2, 0),
            1 - varied / 2 + varied * chance(),
          );
        }
    });
    write('stone', core, put => {
      if (!detail) for (const [from, to] of sides) put(...sideOf(from, to, plinth, high, 0, SINK), 0.7);
      if (plinth) for (const [from, to] of sides) put(...sideOf(from, to, 0, plinth, 0, SINK), 1);
      // its head, seen from a gallery: a strip between each side of the front and the one behind it
      const grown = grownAt(high);
      for (let i = 0; i < front.length - 1; i++) {
        const [[ax, az], [bx, bz]] = [front[i], front[i + 1]];
        put([[ax, high, az], [bx, high, bz], [bx, high, back[i + 1][1]], [ax, high, back[i][1]]].map(([x, y, z]) => [x * grown, y, z * grown]), [0, 1, 0], 0.8); // prettier-ignore
      }
    });
    const hand = Math.min(high * 0.5, 1.2);
    return {
      top: standAt(own, [0, high, 0], wide * grownAt(high), deep * grownAt(high)),
      front: standAt(own, [0, hand, (deep / 2) * grownAt(hand)], wide, undefined, { high }),
      back: standAt(own, [0, hand, (-deep / 2) * grownAt(hand)], wide, undefined, { high, turn: Math.PI }),
    };
  },
);
