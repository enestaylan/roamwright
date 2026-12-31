/**
 * A row of plastic seats in one piece, as they are bolted along the steps of a stand, on a school's beam or in a waiting room. Seat and back are one
 * bent sheet with its sides turned up. They stand on the joints of `raisedRows` with nothing told, whole blocks of them in another colour.
 *
 * ```js
 * import { shellSeats } from 'roamwright/geometry/props/shell-seats.js';
 *
 * shellSeats(into, { wide: 6, colour: 0xc23a2a });
 * shellSeats(into, { wide: 12, others: [{ row: 7, colour: 0xe2c21e }] }); // on `floor.rows`: the eighth row and all behind it are yellow
 * ```
 *
 * @level part
 * @need plastic shell seats in a row, for a stand, a waiting room or a stop, in blocks of colour
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { writeShared } from './shared-corners.js';

// The sheet from the lip under the knees to the rolled edge of the back: shares of the seat's depth forward of its hinge and of the back's height
// over the seat, and how much its sides are turned up there.
const SHEET = [
    [1.04, -0.1, 0],
    [1, -0.01, 0.1],
    [0.6, -0.045, 0.6],
    [0.2, -0.03, 1],
    [0, 0.09, 1],
    [-0.1, 0.45, 0.9],
    [-0.2, 0.93, 0.6],
    [-0.27, 1, 0.3],
  ],
  COARSE = [0, 1, 3, 4, 6],
  SIDES = 0.035, // metres they are turned up by
  THICK = 0.008,
  FEET = 3; // seats between two feet of the beam

// The sheet of one seat, seen from both sides, as corners and triangles.
function sheetOf({ broad, deep, high, tall }, detail) {
  const line = (detail ? COARSE.map(i => SHEET[i]) : SHEET).map(([out, up, turned]) => [out * deep, high + up * tall, turned]),
    across = detail ? [-1, 1] : [-1, -0.72, 0.72, 1],
    point = (i, a) => {
      const [out, y, turned] = line[i],
        [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
        [, ny, nz] = unit(cross([1, 0, 0], [0, after[1] - before[1], after[0] - before[0]])),
        isEdge = Math.abs(a) === 1,
        lift = isEdge ? turned * SIDES : 0;
      return { at: [(a * broad) / 2, y + ny * lift, out + nz * lift], ny, nz, thick: isEdge || !i || i === line.length - 1 ? 0 : THICK };
    },
    corners = [],
    triangles = [],
    n = across.length;
  for (const face of [1, -1]) {
    const from = corners.length;
    for (let i = 0; i < line.length; i++)
      for (const a of across) {
        const { at, ny, nz, thick } = point(i, a),
          off = face < 0 ? -thick : 0; // both sides meet at the rim
        corners.push([at[0], at[1] + ny * off, at[2] + nz * off, 0, ny * face, nz * face, face > 0 ? 1 : 0.72]);
      }
    for (let i = 0; i < line.length - 1; i++)
      for (let k = 0; k < n - 1; k++) {
        const a = from + i * n + k,
          four = face > 0 ? [a, a + 1, a + n + 1, a + n] : [a, a + n, a + n + 1, a + 1];
        triangles.push(four[0], four[1], four[2], four[0], four[2], four[3]);
      }
  }
  return { corners, triangles };
}

/**
 * The row. Its joint is the middle of the floor it stands on. Joints: `seats`, one for each, at the height one sits at.
 */
export const shellSeats = definePart(
  'shellSeats',
  {
    wide: [null, 0.3, 200, 'm'], // of the whole row; null, what the joint has room for
    each: [0.5, 0.35, 3, 'm'], // from the middle of one to the next, as near as the row allows
    high: [0.43, 0.2, 1.2, 'm'],
    deep: [0.4, 0.15, 1, 'm'],
    tall: [0.36, 0.1, 1.2, 'm'], // of the back over the seat
    back: [-0.14, -3, 3, 'm'], // where seat and back meet, before (+) or behind (-) the middle of the row
    colour: [0xc23a2a],
    others: [[]], // `[{ row, stretch, colour }]`: blocks in another colour, by the joint they stand on: from that `row` on, in that `stretch` between two aisles, or both; the last that fits counts
    metal: [0x54575a],
  },
  (into, own) => {
    const { fits, each, high, deep, tall, back, colour, others, metal, seed, detail } = own,
      wide = own.wide ?? (fits?.wide ?? 2) - 0.06,
      count = Math.max(1, Math.floor(wide / each + 0.02)),
      step = wide / count,
      broad = step - 0.05,
      chance = mulberry32(seed),
      { corners, triangles } = sheetOf({ broad, deep, high, tall }, detail),
      block = others.findLast(told => (fits?.row ?? 0) >= (told.row ?? 0) && (told.stretch ?? fits?.stretch) === fits?.stretch),
      paint = C(block?.colour ?? colour),
      seats = [];
    within(into, 'polished', own, builder => {
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) * step - wide / 2,
          tone = 0.94 + 0.1 * chance();
        writeShared(
          builder,
          corners.map(([px, y, z, nx, ny, nz, bright]) => [px + x, y, z + back, nx, ny, nz, bright * tone]),
          triangles,
          paint,
        );
        seats.push(standAt(own, [x, high - 0.01, back + deep * 0.5], broad, deep));
      }
    });
    within(into, 'iron', own, builder => {
      const { tube, plate } = metalBench(builder, own, metal),
        z = back + deep * 0.42,
        y = high - 0.06 - tall * 0.05,
        feet = Math.max(1, Math.round(count / FEET));
      tube([[-wide / 2 + 0.04, y, z], [wide / 2 - 0.04, y, z]], { thick: 0.045 }); // prettier-ignore
      for (let i = 0; i <= feet; i++) {
        const x = (i / feet - 0.5) * (wide - 0.3);
        plate([x, 0, z], [x, y, z], 0.045, 0.045);
        if (!detail) plate([x, 0.005, z - 0.1], [x, 0.005, z + 0.1], 0.08, 0.01, { across: [1, 0, 0] });
      }
    });
    return { seats };
  },
);
