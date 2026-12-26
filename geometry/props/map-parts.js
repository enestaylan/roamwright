/**
 * A map drawn on a hide or a sheet, spread over a table with its rivers, its roads and its towns in faded ink, or one town's
 * walls in rings and a wash of colour over its quarters, and what holds its corners down.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { spreadMap } from 'roamwright/geometry/props/map-parts.js';
 *
 * const sheet = new GeometryBuilder();
 * spreadMap(sheet, { at: standing(0, 0.8, 0), wide: 1.5, deep: 0.86 });
 * ```
 *
 * @level part
 * @need a map on a table, spread out and weighted at its corners
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { within } from './craft.js';
import { flatPiece, roundOutline } from './timber.js';

/** The map, the middle of its underside at the joint, its lower edge to the front. */
export const spreadMap = definePart(
  'spreadMap',
  {
    wide: [1.5, 0.1, 12, 'm'],
    deep: [0.86, 0.1, 12, 'm'],
    thick: [0.006, 0.001, 0.05, 'm'],
    rivers: [3, 0, 12],
    roads: [2, 0, 12],
    towns: [9, 0, 80],
    walls: [0, 0, 12], // rings of a town's walls or tiers round its middle
    blots: [0, 0, 60], // of a wash of colour over it, as of streets struck out one by one
    weights: [4, 0, 4], // stones on its corners
    paper: [0xc8b68e],
    ink: [0x5a4a36],
    water: [0x6b7466],
    stone: [0x5a5048],
    wash: [0x8a1e16],
  },
  (into, own) => {
    const { wide, deep, thick, weights, seed } = own,
      shapes = into.shapes ?? defaultUnitShapes(),
      chance = mulberry32(seed),
      [paper, ink, water, stone, wash] = [own.paper, own.ink, own.water, own.stone, own.wash].map(color => C(color)),
      // a line drawn over the sheet from one edge to the other, in short strokes that wander
      drawn = (builder, color, broad, way) => {
        let [x, z, turn] = [(chance() - 0.5) * wide * 0.8, -deep * 0.44, way + (chance() - 0.5)];
        const stroke = deep * 0.08;
        for (let i = 0; i < 26; i++) {
          const [toX, toZ] = [x + Math.sin(turn) * stroke, z + Math.cos(turn) * stroke];
          if (Math.abs(toX) > wide * 0.46 || Math.abs(toZ) > deep * 0.46) break;
          builder.box((x + toX) / 2, thick, (z + toZ) / 2, broad, 0.0012, stroke * 1.12, color, turn);
          [x, z, turn] = [toX, toZ, turn + (chance() - 0.5) * 0.9];
        }
      };
    within(into, 'cloth', own, builder => {
      builder.box(0, 0, 0, wide, thick, deep, paper);
      for (let i = 0; i < own.rivers; i++) drawn(builder, water, 0.009, 0);
      for (let i = 0; i < own.roads; i++) drawn(builder, ink, 0.004, chance() < 0.5 ? 0.9 : -0.9);
      for (let i = 0; i < own.towns; i++)
        builder.box((chance() - 0.5) * wide * 0.84, thick, (chance() - 0.5) * deep * 0.84, 0.018, 0.0014, 0.018, ink, chance() * TAU);
      for (let ring = 0; ring < own.walls; ring++)
        for (let k = 0, strokes = 18 + 6 * ring; k < strokes; k++) {
          const a = (k / strokes) * TAU,
            reach = (0.16 + (0.26 * (ring + 0.5)) / own.walls) * (1 + 0.05 * Math.sin(a * 3 + ring)),
            long = (reach * TAU * 0.72 * Math.min(wide, deep)) / strokes;
          builder.box(Math.cos(a) * reach * wide, thick, Math.sin(a) * reach * deep, 0.006, 0.0013, long, ink, -a);
        }
      for (let i = 0; i < own.blots; i++) {
        const [a, reach, size] = [chance() * TAU, 0.06 + 0.3 * chance(), deep * (0.06 + 0.1 * chance())],
          edge = roundOutline(size, size * 0.8, 12).map(([x, z]) => {
            const stray = 0.82 + 0.3 * chance();
            return [Math.cos(a) * reach * wide * 0.8 + x * stray, Math.sin(a) * reach * deep + z * stray];
          });
        flatPiece(builder, edge, { low: thick, high: thick + 0.0016 + 0.0002 * i, ease: 0, tone: 0.75 + 0.45 * chance() }, wash);
      }
      for (let i = 0; i < weights; i++) {
        const place = TRS((i % 2 ? 0.46 : -0.46) * wide, thick + 0.014, (i < 2 ? -0.45 : 0.45) * deep, 0.056, 0.042, 0.05, chance() * TAU);
        builder.add(shapes.sph, stone, place);
      }
    });
    return {};
  },
);
