/**
 * What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest; metal bands round
 * its posts; and a small wheel of metal, a token, a badge or a brooch.
 *
 * ```js
 * sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
 * wheelToken(into, { wide: 0.11, spokes: 6 }); // it lies flat
 * ```
 *
 * @level part
 * @need an ornament to crown a back, a gate or a chest with, or bands of metal round its posts; a badge, a token or a brooch like a wheel
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C, TRS, defaultUnitShapes } from '../builder/primitives.js';
import { sweepTube } from '../shapes/swept-tube.js';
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

/** A small wheel of metal with its spokes and a hub of another color, lying flat, its foot on the joint. No joints. */
export const wheelToken = definePart(
  'wheelToken',
  {
    wide: [0.11, 0.01, 4, 'm'],
    thick: [0.014, 0.001, 0.5, 'm'], // of its rim
    spokes: [6, 2, 40],
    hub: [0.2, 0, 0.8, 'times'], // how broad beside the whole
    color: [0xa98a44],
    heart: [0x5a4a2a],
    of: ['iron'],
  },
  (into, own) => {
    const { wide, thick, spokes, hub, color, heart, of, detail } = own,
      out = (wide - thick) / 2,
      sides = detail ? 12 : 28,
      rim = Array.from({ length: sides + 1 }, (_, i) => [Math.sin((i * TAU) / sides) * out, thick / 2, Math.cos((i * TAU) / sides) * out]);
    within(into, of, own, builder => {
      const metal = C(color),
        { cyl16: drum } = defaultUnitShapes();
      sweepTube(builder, rim, { sides: detail ? 4 : 8, color: metal, radius: () => thick / 2 });
      for (let i = 0; i < spokes; i++) {
        const angle = (i * TAU) / spokes;
        builder.box(
          ...[(Math.sin(angle) * out) / 2, thick * 0.2, (Math.cos(angle) * out) / 2, thick * 0.55, thick * 0.6, out, metal, angle],
        );
      }
      if (hub) builder.add(drum, C(heart), TRS(0, 0, 0, wide * hub, thick * 1.2, wide * hub));
    });
    return {};
  },
);
