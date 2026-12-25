/**
 * What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest, and metal bands round
 * its posts.
 *
 * ```js
 * sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
 * ```
 *
 * @level part
 * @need an ornament to crown a back, a gate or a chest with, or bands of metal round its posts
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { within } from './craft.js';

/** Half a sun rising from a rail as broad as what it stands on, every other ray long. */
export const sunburst = definePart(
  'sunburst',
  {
    wide: [null, 0.1, 12, 'm'], // its rail
    thick: [0.12, 0.01, 2, 'm'],
    reach: [0.33, 0.05, 6, 'm'], // from its middle to the ends of the long rays
    rays: [13, 3, 61],
    color: [0xc99c50],
    heart: [null], // the disc its rays come from, where that is of another stuff
    of: ['polished'], // the stuff, whose builder it goes into
  },
  (into, own) => {
    const { fits, thick, reach, rays, color, heart, of } = own,
      wide = own.wide ?? (fits?.wide ?? 0.9) + 0.02,
      rail = thick * 0.6,
      middle = rail + reach * 0.1;
    within(into, of, own, builder => {
      const gilt = C(color),
        { sph: ball } = defaultUnitShapes();
      builder.box(0, 0, 0, wide, rail, thick, gilt);
      for (let i = 0; i < rays; i++) {
        const a = (i * TAU) / 2 / (rays - 1),
          from = reach * 0.3;
        builder.box(
          ...[Math.cos(a) * from, middle + Math.sin(a) * from, 0],
          ...[reach * 0.09, reach * (i % 2 ? 0.4 : 0.7), thick / 3, gilt],
          ...[0, 0, a - TAU / 4],
        );
      }
      if (heart !== null) builder.add(ball, C(heart), TRS(0, middle, thick * 0.25, reach * 0.86, reach * 0.86, thick * 0.9));
      builder.add(ball, gilt, TRS(0, middle, thick * 0.65, reach * 0.5, reach * 0.5, thick * 0.65));
    });
    return {};
  },
);

/**
 * Bands of metal round a square post: a row on a joint that stands along one, as `legs.posts` or `back.posts`, with `wide: null, deep: null`,
 * for a whole's breadth is not its posts'.
 */
export const postBands = definePart(
  'postBands',
  {
    wide: [null, 0.01, 4, 'm'], // the post's own thickness; `deep` likewise
    deep: [null, 0.01, 4, 'm'],
    tall: [null, 0.02, 20, 'm'], // how long the post is
    bands: [[0.05, 0.5, 0.95]], // how high up it each lies, as shares
    band: [0.05, 0.002, 1, 'm'], // how high each is
    over: [0.012, 0.001, 0.3, 'm'], // how far it stands out
    color: [0xc99c50],
    of: ['polished'],
  },
  (into, own) => {
    const { fits, bands, band, over, color, of } = own,
      wide = (own.wide ?? fits?.wide ?? 0.1) + over * 2,
      deep = (own.deep ?? fits?.deep ?? 0.1) + over * 2,
      tall = own.tall ?? fits?.high ?? 1;
    within(into, of, own, builder => {
      for (const share of bands) builder.box(0, Math.min(tall - band, Math.max(0, share * tall - band / 2)), 0, wide, band, deep, C(color));
    });
    return {};
  },
);
