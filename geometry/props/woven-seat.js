/**
 * An armchair woven of cane, straw or plastic: its back and its arms are one wall round whoever sits in it, each strand before one upright and behind the next.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { wovenChair } from 'roamwright/geometry/props/woven-seat.js';
 *
 * wovenChair(new GeometryBuilder(), { cane: 0x7a5836, cushion: 0xd8cfb8 });
 * ```
 *
 * @level part
 * @need a wicker or rattan chair for a garden, a court or a terrace
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeShared } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { bentRod, turned } from './turned.js';

const SWEEP = Math.PI * 0.76, // to either side, from straight behind to the front of an arm
  // round one strand: how far out of its middle, how high, how bright
  STRAND = [
    [0, -0.52, 0.5],
    [0.5, 0, 1],
    [0, 0.52, 0.5],
    [-0.5, 0, 0.86],
  ];

/** The chair, its feet on the floor, looking to +z. Joint: `seat`. */
export const wovenChair = definePart(
  'wovenChair',
  {
    wide: [0.62, 0.2, 3, 'm'],
    deep: [0.6, 0.2, 2.4, 'm'],
    high: [0.42, 0.12, 0.8, 'm'], // of the seat
    back: [0.4, 0.05, 1.6, 'm'], // the rim over the seat, behind
    arms: [0.55, 0, 1], // as a share of that, at the front
    spread: [0.16, 0, 0.6, 'times'], // how much narrower it is at its foot
    skirt: [0.22, 0, 0.7, 'm'], // where the weave begins over the floor; 0 for one that is woven to the ground
    strand: [0.034, 0.01, 0.12, 'm'],
    cane: [0x7b5a38],
    cushion: [null], // its colour; none, if not said
    metal: [0x4c3a28],
  },
  (into, own) => {
    const { wide, deep, high, back, arms, spread, skirt, strand, cane, cushion, metal, detail, seed } = own,
      foot = Math.min(skirt, high - 0.06),
      steps = detail ? 10 : Math.max(16, 2 * Math.round((wide + deep) / 0.09)),
      rim = share => high + back * (1 - (1 - arms) * Math.abs(share) ** 1.6),
      // a point of the wall: `share` -1 to 1 from arm to arm, `up` 0 to 1 from its foot to its rim, `out` metres before its middle
      at = (share, up, out = 0) => {
        const y = foot + (rim(share) - foot) * up,
          angle = share * SWEEP,
          size = 1 - spread * (1 - Math.min(1, y / (high + back))),
          [sin, cos] = [Math.sin(angle), Math.cos(angle)];
        return { p: [sin * ((wide / 2) * size + out), y, -cos * ((deep / 2) * size + out)], n: [sin, 0, -cos] };
      },
      shares = Array.from({ length: steps + 1 }, (_, i) => (2 * i) / steps - 1);
    within(into, 'cloth', own, builder => {
      const corners = [],
        triangles = [],
        rows = detail ? 1 : Math.max(3, Math.round((high + back - foot) / strand));
      if (detail)
        // from afar a wall with two faces
        for (const side of [1, -1]) {
          const first = corners.length;
          for (const share of shares)
            for (const up of [0, 1]) {
              const { p, n } = at(share, up, side * strand * 0.3);
              corners.push([...p, n[0] * side, 0, n[2] * side, 0.74 + 0.14 * up]);
            }
          for (let i = 0; i < steps; i++) {
            const [a, b] = [first + i * 2, first + i * 2 + 2];
            triangles.push(...(side > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
          }
        }
      else
        for (let row = 0; row < rows; row++) {
          const first = corners.length,
            wave = Math.sin(seed * 3.7 + row * 17.3) * 5341.7,
            tone = 0.84 + 0.28 * (wave - Math.floor(wave));
          shares.forEach((share, i) => {
            const front = (i + row) % 2 ? 1 : -1,
              tall = (rim(share) - foot) / rows;
            for (const [out, up, bright] of STRAND) {
              const { p, n } = at(share, (row + 0.5) / rows, front * strand * 0.2 + out * strand * 0.5),
                long = Math.hypot(out, up);
              corners.push([
                p[0],
                p[1] + up * tall,
                p[2],
                (n[0] * out) / long,
                up / long,
                (n[2] * out) / long,
                bright * tone * (front > 0 ? 1.06 : 0.8),
              ]);
            }
          });
          for (let i = 0; i < steps; i++)
            for (let k = 0; k < 4; k++) {
              const a = first + i * 4 + k,
                b = a + 4,
                up = (k + 1) % 4;
              triangles.push(a, first + i * 4 + up, b, b, first + i * 4 + up, first + (i + 1) * 4 + up);
            }
        }
      writeShared(builder, corners, triangles, C(cane));
      // the seat, woven too, on a ring of cane
      const size = 1 - spread * (1 - high / (high + back)),
        radius = (wide / 2) * size - strand * 0.4,
        flat = ((deep / 2) * size - strand * 0.4) / radius,
        sides = [28, 14, 8][detail];
      turned(builder, [[0, high - 0.07, 0.6], [radius * 0.98, high - 0.07, 0.62], [radius, high - 0.03, 0.9], [radius * 0.96, high, 0.95], [0, high - 0.006, 0.86]], { sides, flat }, C(cane)); // prettier-ignore
      if (cushion !== null)
        turned(builder, [[radius * 0.86, high - 0.002, 0.7], [radius * 0.92, high + 0.025, 0.95], [radius * 0.84, high + 0.052, 1.04], [0, high + 0.062, 1.02]], { sides, flat }, C(cushion)); // prettier-ignore
      if (detail < 2) {
        // a thick rod along the rim, down both arms
        const rod = [0, 0.5]
          .map(up => at(-1, up).p)
          .concat(
            shares.map(share => at(share, 1).p),
            [0.5, 0].map(up => at(1, up).p),
          );
        bentRod(builder, rod, { thick: strand * 1.1, across: [0, 1, 0], twist: detail ? 0 : 0.45 }, C(cane));
      }
    });
    if (foot > 0.03)
      within(into, 'iron', own, builder => {
        const { tube } = metalBench(builder, own, metal);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            tube(
              [
                [a * wide * 0.33, 0, b * deep * 0.33],
                [a * wide * 0.32, high - 0.05, b * deep * 0.32],
              ],
              { thick: 0.026 },
            );
      });
    return { seat: standAt(own, [0, high + (cushion === null ? 0 : 0.055), 0.03], wide * 0.8, deep * 0.8) };
  },
);
