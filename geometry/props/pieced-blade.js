/**
 * A blade that was never forged whole: shards of unlike stuffs set edge to edge and run together, so that it looks mottled and uneven, and its two edges
 * are pieced each after its own fashion. For a cursed sword, a blade of flint and iron, or one mended too often.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { piecedBlade } from 'roamwright/geometry/props/pieced-blade.js';
 *
 * const into = new GeometryBuilder();
 * const { tip } = piecedBlade(into, { long: 1.2, wide: 0.07, pieces: 26, tones: [0x7d8188, 0x5d6067, 0x141318], flecks: 40, seed: 9 });
 * ```
 *
 * @level part
 * @need a blade pieced together from shards, mottled, frosted or spotted with blood
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C, TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { within } from './craft.js';

const SHAPES = plainUnitShapes(),
  POINT = 0.12, // the share of its length in which it runs out to its point
  FLECK_COLOURS = [0xd5dde4, 0x23100e];

/** The blade, from its joint along +z, its flats to either side of x and its edges along y, as `blade` lies. Joint: `tip`. */
export const piecedBlade = definePart(
  'piecedBlade',
  {
    long: [1, 0.05, 4, 'm'],
    wide: [0.07, 0.01, 0.6, 'm'], // where it leaves the hilt; it narrows from there, and then runs to a point
    narrows: [0.3, 0, 0.9], // by this share of its breadth before the point begins
    thick: [0.01, 0.002, 0.1, 'm'],
    pieces: [24, 2, 200], // in all, half of them along each edge
    tones: [[0x7d8188, 0x5d6067, 0x9aa0a6, 0x141318]], // what the shards are of, by turns of chance; two alike never lie side by side
    uneven: [0.12, 0, 0.6], // how far a shard may stand out past the edge or fall short of it, a share of the breadth
    flecks: [0, 0, 400], // spots on both its flats,
    fleck: [0.014, 0.002, 0.1, 'm'], // so large
    fleckColours: [FLECK_COLOURS], // and of these: rime and dried blood, if not said
  },
  (into, own) => {
    const { long, wide, narrows, thick, pieces, tones, uneven, flecks, fleck, seed } = own,
      chance = mulberry32(seed),
      half = t => (wide / 2) * (t < 1 - POINT ? 1 - (narrows * t) / (1 - POINT) : ((1 - narrows) * (1 - t)) / POINT),
      painted = tones.map(tone => paint(into, tone)),
      shade = (colour, by) => {
        const light = 1 + (chance() - 0.5) * by;
        return colour.map(part => part * light);
      },
      each = Math.max(1, Math.round(pieces / 2));
    within(into, 'iron', own, builder => {
      for (const side of [-1, 1]) {
        const cuts = Array.from({ length: each }, () => 0.35 + chance()),
          whole = cuts.reduce((sum, cut) => sum + cut, 0);
        let z = 0,
          last = -1;
        for (const cut of cuts) {
          const run = (long * cut) / whole,
            at = z + run / 2,
            broad = Math.max(0.002, half(at / long) * (1 + (chance() - 0.5) * 2 * uneven));
          let tone = Math.floor(chance() * painted.length);
          if (tone === last) tone = (tone + 1) % painted.length;
          last = tone;
          builder.add(
            SHAPES.box,
            shade(painted[tone], 0.2),
            TRS(0, (side * broad) / 2 - broad / 2, at, thick * (0.9 + 0.35 * chance()), broad, run, 0),
          );
          z += run;
        }
      }
      for (let i = 0; i < flecks; i++) {
        const t = chance() * 0.94,
          size = fleck * (0.5 + 0.8 * chance()),
          colour = C(own.fleckColours[i % own.fleckColours.length]);
        builder.add(
          SHAPES.box,
          shade(colour, 0.2),
          TRS((i % 4 < 2 ? 1 : -1) * thick * 0.62, (chance() - 0.5) * 1.6 * half(t), t * long, 0.002, size * 0.7, size, 0, chance() * 3),
        );
      }
    });
    return { tip: jointAt(own, long) };
  },
);
