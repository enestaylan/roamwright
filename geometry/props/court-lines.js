/**
 * The lines of playing courts as data, and the part that paints them: basketball, volleyball, badminton, tennis and handball by their rules' own
 * measures, or a court of a world's own told in the same words. A court lies along x, its middle at the joint.
 *
 * ```js
 * import { courtLines, courtPlan } from 'roamwright/geometry/props/court-lines.js';
 *
 * courtLines(into, { court: 'basketball', color: 0xf4f1e8, floor: 0xb98a58, around: 1.5 }); // on a floor of its own
 * courtLines(into, { court: 'badminton', around: 1.2, runoff: 0x395a83 }); // a blue border, existing floor within
 * courtLines(into, { court: 'volleyball', color: 0x2f5f9a }); // over another's, in its own color
 * courtLines(into, { court: { long: 18, wide: 6, lines: [{ ring: [0, 0], radius: 2 }, { from: [0, -3], to: [0, 3] }] } }); // for a duel
 * const { long, wide } = courtPlan('tennis'); // metres
 * ```
 *
 * @level part
 * @need the lines of a playing court on a floor or a yard, by the measures of its game, or of a ring to fight in
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { arcOf, paintedLine } from './painted-line.js';
import { writeShared } from './shared-corners.js';

const HALF = Math.PI / 2,
  // the far side of a court as its near one: whatever is told with `twice` is painted at both ends
  box = (x, z, wide, deep) => ({ box: [x, z, wide, deep], twice: true });

/**
 * The courts, metres. `lines` are what lies within the edge: `{ from, to }`, `{ ring, radius, start, end }` (radians from +x towards +z), or
 * `{ box: [x, z, along x, along z] }` by its middle; one told `twice` lies at the other end too.
 */
export const COURTS = Object.freeze({
  basketball: {
    long: 28,
    wide: 15,
    line: 0.05,
    lines: [
      { from: [0, -7.5], to: [0, 7.5] },
      { ring: [0, 0], radius: 1.8 },
      box(-11.1, 0, 5.8, 4.9),
      { ring: [-8.2, 0], radius: 1.8, start: -HALF, end: HALF, twice: true },
      { ring: [-12.425, 0], radius: 6.75, start: -1.359, end: 1.359, twice: true },
      { from: [-14, -6.6], to: [-11.008, -6.6], twice: true },
      { from: [-14, 6.6], to: [-11.008, 6.6], twice: true },
      { ring: [-12.425, 0], radius: 1.25, start: -HALF, end: HALF, twice: true },
    ],
  },
  volleyball: {
    long: 18,
    wide: 9,
    line: 0.05,
    lines: [
      { from: [0, -4.5], to: [0, 4.5] },
      { from: [-3, -4.5], to: [-3, 4.5], twice: true },
    ],
  },
  badminton: {
    long: 13.4,
    wide: 6.1,
    line: 0.04,
    lines: [
      { from: [-6.7, -2.59], to: [6.7, -2.59] },
      { from: [-6.7, 2.59], to: [6.7, 2.59] },
      { from: [-1.98, -3.05], to: [-1.98, 3.05], twice: true },
      { from: [-5.94, -3.05], to: [-5.94, 3.05], twice: true },
      { from: [-6.7, 0], to: [-1.98, 0], twice: true },
    ],
  },
  tennis: {
    long: 23.77,
    wide: 10.97,
    line: 0.05,
    lines: [
      { from: [-11.885, -4.115], to: [11.885, -4.115] },
      { from: [-11.885, 4.115], to: [11.885, 4.115] },
      { from: [-6.4, -4.115], to: [-6.4, 4.115], twice: true },
      { from: [-6.4, 0], to: [6.4, 0] },
    ],
  },
  handball: {
    long: 40,
    wide: 20,
    line: 0.05,
    lines: [
      { from: [0, -10], to: [0, 10] },
      { ring: [-20, -1.5], radius: 6, start: -HALF, end: 0, twice: true },
      { ring: [-20, 1.5], radius: 6, start: 0, end: HALF, twice: true },
      { from: [-14, -1.5], to: [-14, 1.5], twice: true },
      { from: [-13, -0.5], to: [-13, 0.5], twice: true },
    ],
  },
});

/**
 * A court as points to walk or to paint.
 *
 * @param {string | { long: number, wide: number, line?: number, lines?: object[] }} court One of {@link COURTS}, or one told in the same words.
 * @param {number} [each=0.12] Radians from a point of a ring to the next.
 * @returns {{ long: number, wide: number, line: number, paths: { points: number[][], closed: boolean }[] }} Its edge first; `[x, z]` metres.
 */
export function courtPlan(court, each = 0.12) {
  const told = typeof court === 'string' ? COURTS[court] : court;
  if (!told) throw new Error(`There is no court "${court}". It is one of ${Object.keys(COURTS).join(', ')}, or { long, wide, lines }.`);
  const { long, wide, line = 0.05, lines = [] } = told,
    around = (x, z, along, across) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => [x + (a * along) / 2, z + (b * across) / 2]),
    pathOf = ({ from, to, ring, radius, start = 0, end = Math.PI * 2, box: square }) => {
      if (ring) return { points: arcOf(radius, { middle: ring, from: start, to: end, each }), closed: end - start > Math.PI * 2 - 1e-6 };
      if (square) return { points: around(...square), closed: true };
      return { points: [from, to], closed: false };
    },
    paths = [{ points: around(0, 0, long - line, wide - line), closed: true }]; // the edge belongs to the court
  for (const each of lines) {
    const path = pathOf(each);
    paths.push(path);
    if (each.twice) paths.push({ ...path, points: path.points.map(([x, z]) => [-x, -z]) });
  }
  return { long, wide, line, paths };
}

/** The lines, and a floor of its own under them where it is told of one. Joints: `ends`, the middle of each short edge, looking in; `middle`. */
export const courtLines = definePart(
  'courtLines',
  {
    court: ['basketball'], // one of COURTS, or { long, wide, lines }
    color: [0xf2efe6],
    line: [null, 0.01, 1, 'm'], // its lines' breadth; null, by the game's rules
    floor: [null], // the color of a floor of its own; null to leave the playing surface visible
    around: [0, 0, 40, 'm'], // how far that floor goes on past the edge
    runoff: [null], // a separate color for the strip `around` the court
    key: [null], // the color the boxes within it are filled with; null for none
    over: [0.01, 0, 0.1, 'm'], // how high its paint lies: another court's over it a little higher
  },
  (into, own) => {
    const { court, color, floor, around, runoff, key, over, detail } = own,
      { long, wide, line, paths } = courtPlan(court, detail ? 0.3 : 0.12);
    within(into, 'polished', own, builder => {
      const flat = (x, z, along, across, high, paint) =>
        writeShared(
          builder,
          [
            [-1, 1],
            [1, 1],
            [1, -1],
            [-1, -1],
          ].map(([a, b]) => [x + (a * along) / 2, high, z + (b * across) / 2, 0, 1, 0, 1]),
          [0, 1, 2, 0, 2, 3],
          paint,
        );
      // Butt the end strips against the sides. Paint nothing twice, even where the court has a floor of its own.
      const extra = runoff === null ? 2 * around : 0;
      if (floor !== null) flat(0, 0, long + extra, wide + extra, over / 2, C(floor));
      if (runoff !== null && around > 0) {
        const paint = C(runoff);
        for (const side of [-1, 1]) {
          flat((side * (long + around)) / 2, 0, around, wide, over / 2, paint);
          flat(0, (side * (wide + around)) / 2, long + 2 * around, around, over / 2, paint);
        }
      }
      if (key !== null)
        for (const { points, closed } of paths.slice(1))
          if (closed && points.length === 4)
            flat(
              (points[0][0] + points[2][0]) / 2,
              (points[0][1] + points[2][1]) / 2,
              Math.abs(points[2][0] - points[0][0]),
              Math.abs(points[2][1] - points[0][1]),
              over * 0.75,
              C(key),
            );
      for (const { points, closed } of paths) paintedLine(builder, points, { wide: own.line ?? line, closed, lies: true, over }, C(color));
    });
    return {
      ends: [-1, 1].map(side => standAt(own, [(side * long) / 2, 0, 0], wide, undefined, { turn: -side * HALF })),
      middle: standAt(own, [0, 0, 0], long, wide),
    };
  },
);
