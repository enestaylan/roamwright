/**
 * Necklaces laid on velvet forms, sized to a shelf or a glass case. The chains follow the
 * changing curve of the shoulders down to the front of the display.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { necklaceDisplay } from 'roamwright/geometry/props/necklace-display.js';
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * const into = new GeometryBuilder();
 * necklaceDisplay(into, { wide: 0.6, every: 0.28, velvet: 0x242325 });
 * buildThing(into, 'jewelCounter', { wide: 2.3, chains: [0xd3aa54, 0xc4c7cf] });
 * ```
 *
 * @level part
 * @need a jeweller's window, a necklace stand or a counter of jewellery under glass
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { bentRod, radiusAt, turned } from './turned.js';

const PROFILE = [
  [0,0], [0.64,0], [0.7,0.06], [0.97,0.51], [1,0.59], [0.94,0.65],
  [0.56,0.75], [0.44,0.8], [0.41,0.97], [0.37,1], [0,1],
]; // prettier-ignore
const FLAT = 0.54; // depth of the shoulders relative to their breadth

/** A row of stands on a shelf. Joint: `tops`, the top of each neck. */
export const necklaceDisplay = definePart(
  'necklaceDisplay',
  {
    wide: [null, 0.08, 12, 'm'], // null takes the shelf's breadth, likewise deep and high
    deep: [null, 0.08, 2, 'm'],
    high: [null, 0.08, 1, 'm'],
    every: [0.29, 0.08, 1, 'm'], // approximate spacing
    velvet: [0xf3e8ca],
    chains: [[0xd5a13a, 0xb9b7b0, 0xc47e43]],
  },
  (into, { wide, deep, high, every, velvet, chains, fits, seed, detail, ...place }) => {
    const span = wide ?? fits?.wide ?? 1.2,
      depth = deep ?? fits?.deep ?? 0.32,
      height = high ?? fits?.high ?? 0.4,
      count = Math.max(1, Math.round(span / every)),
      pitch = span / count,
      chance = mulberry32(seed),
      steps = detail ? 12 : 24;
    const tops = Array.from({ length: count }, (_, i) => {
      const x = pitch * (i + 0.5) - span / 2,
        tall = Math.min(height * 0.88, pitch * 1.3, depth * 2.1) * (0.78 + 0.22 * chance()),
        half = tall * 0.34,
        profile = PROFILE.map(([radius, up]) => [radius * half, up * tall]),
        drop = 0.34 + chance() * 0.31,
        metal = chains[Math.floor(chance() * chains.length)];
      within(into, 'cloth', place, builder => turned(builder, profile, { flat: FLAT, sides: steps, at: [x, 0, 0] }, C(velvet)));
      const chain = Array.from({ length: steps }, (_, step) => {
        const angle = (step * Math.PI * 2) / steps,
          forward = Math.cos(angle),
          y = tall * (0.86 - drop * ((1 + forward) / 2) ** 3),
          radius = radiusAt(profile, y) + tall * 0.008;
        return [x + Math.sin(angle) * radius, y, forward * radius * FLAT];
      });
      within(into, 'polished', place, builder =>
        bentRod(builder, chain, { thick: tall * 0.023, sides: detail ? 4 : 7, across: [0, 1, 0], closed: true }, C(metal)),
      );
      return standAt(place, [x, tall, 0], half * 0.74, half * 0.74 * FLAT);
    });
    return { tops };
  },
);
