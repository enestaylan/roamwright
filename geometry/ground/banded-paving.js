/**
 * A court laid in squares of slabs between bands of another stone, as the `aprons` of a plan's `around` or of a laid ground, and where its squares and the crossings of
 * its bands have their middles, for the columns, trees or lamps that stand in them. Worker-safe.
 *
 * ```js
 * import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';
 *
 * const court = bandedPaving({ at: [2, -10], bays: [4, 2], bay: [6, 5], band: 0.5, y: -0.5, slab: { surface: 'flags', colour: 0xdad7ce }, strip: { surface: 'setts', colour: 0x6f5644 } });
 * export const around = { aprons: court.aprons, things: [{ thing: 'column', y: -0.5, places: court.middles }] };
 * ```
 *
 * @level part
 * @need a square or a court paved in fields with bands between them
 * @module
 */

const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore

/**
 * @param {object} court
 * @param {number[]} [court.at=[0, 0]] `[x, z]`, its corner of least x and z, metres: the outer edge of its bands.
 * @param {number[]} [court.bays=[3, 3]] How many squares `[across, down]`.
 * @param {number[]} [court.bay=[5, 5]] How far it is from one band to the next, `[across, down]`, metres: a square and one band.
 * @param {number} [court.band=0.5] How broad a band is; 0 for squares that meet.
 * @param {number} [court.y=0] Its height.
 * @param {{ surface?: string, colour?: number, wear?: number }} [court.slab] What the squares are of.
 * @param {{ surface?: string, colour?: number, wear?: number }} [court.strip] And the bands.
 * @param {{ surface?: string, colour?: number, wear?: number }} [court.other] What every second square is of, as on a board.
 * @returns {{ aprons: object[], middles: number[][], crossings: number[][], size: number[] }} `middles` of the squares and `crossings` of the bands as `[x, z, 0]`, row by row; `size` is the whole's.
 */
export function bandedPaving({
  at: [left, back] = [0, 0],
  bays: [across, down] = [3, 3],
  bay: [wide, deep] = [5, 5],
  band = 0.5,
  y = 0,
  slab = { surface: 'flags', colour: 0xcfcabd },
  strip = { surface: 'setts', colour: 0x6f5644 },
  other = slab,
}) {
  const size = [across * wide + band, down * deep + band],
    fields = Array.from({ length: across * down }, (_, i) => [i % across, Math.floor(i / across)]),
    long = Array.from({ length: down + 1 }, (_, k) => k * deep + back), // the bands that go across from side to side, and pieces of the others between them
    short = Array.from({ length: (across + 1) * down }, (_, i) => [
      (i % (across + 1)) * wide + left,
      Math.floor(i / (across + 1)) * deep + back,
    ]);
  return {
    aprons: [
      ...fields.map(([i, k]) => ({
        ...((i + k) % 2 ? other : slab),
        ...{ y, outline: box(left + i * wide + band, back + k * deep + band, left + (i + 1) * wide, back + (k + 1) * deep) },
      })),
      ...(band > 0
        ? [
            ...long.map(z => ({ ...strip, y, outline: box(left, z, left + size[0], z + band) })),
            ...short.map(([x, z]) => ({ ...strip, y, outline: box(x, z + band, x + band, z + deep) })),
          ]
        : []),
    ],
    middles: fields.map(([i, k]) => [left + (i + 0.5) * wide + band / 2, back + (k + 0.5) * deep + band / 2, 0]),
    crossings: long.flatMap(z => Array.from({ length: across + 1 }, (_, i) => [left + i * wide + band / 2, z + band / 2, 0])),
    size,
  };
}
