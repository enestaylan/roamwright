/**
 * What is drawn before a window of today: a cloth on a roller, level slats that tilt, or strips that hang side by side.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { windowBlind } from 'roamwright/geometry/props/window-blind.js';
 *
 * windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, drawn: 0.4 }); // a cloth, let down less than half
 * windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, make: 'slats', tilt: 0.6, color: 0x9a7650 }); // of wood, half open
 * windowBlind(new GeometryBuilder(), { wide: 2.4, high: 2.2, make: 'strips', drawn: 0.5, tilt: 1.2 }); // pushed to one side
 * ```
 *
 * @level part
 * @need a blind for a window: a roller, slats or upright strips
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { writeSheet } from './shared-corners.js';
import { metalBench } from './sheet-metal.js';
import { bentRod } from './turned.js';

const RAIL = 0xe8e8e4,
  CORD = 0xd8d6ce,
  HEAD = [0.045, 0.05], // metres high and deep: the case the blind hangs in
  FOOT = 0.022, // metres: the bar at its lower edge
  PACKED = 0.0045, // metres each slat takes where they lie on one another
  BUNCHED = 0.028, // and each strip, pushed to the side
  MAKES = ['roller', 'slats', 'strips'];

/** A blind before a window. Its joint is at the middle of the window's upper edge, on the wall, and it hangs from there. Joint: `foot`, its lower edge. */
export const windowBlind = definePart(
  'windowBlind',
  {
    wide: [1.2, 0.2, 12, 'm'],
    high: [1.5, 0.2, 9, 'm'], // of the window it is made for
    drawn: [1, 0, 1], // how much of the window it covers
    make: ['roller'], // or 'slats', 'strips'
    tilt: [0.35, -1.5, 1.5, 'radians'], // of slats and strips: 0 lies open, 1.5 shut
    each: [null, 0.01, 0.5, 'm'], // how broad a slat or a strip is; 0.025 and 0.09 if not said
    off: [0.05, 0, 0.5, 'm'], // its cloth before the wall
    askew: [0, -0.2, 0.2], // how much deeper one end of slats hangs than the other, as a share of its breadth: a cord that has slipped
    chain: [true],
    of: ['cloth'],
    color: [0xe4dfd0],
    rail: [RAIL],
  },
  (into, own) => {
    const { wide, high, drawn, make, tilt, off, askew, chain, of, color, rail, seed, detail } = own,
      each = own.each ?? (make === 'strips' ? 0.09 : 0.025),
      half = wide / 2,
      cloth = C(color),
      top = -HEAD[0];
    if (!MAKES.includes(make)) throw new Error(`windowBlind has no make "${make}". It is one of ${MAKES.join(', ')}.`);
    let low = Math.min(top - 0.03, -high * drawn); // its lower edge
    within(into, 'polished', own, builder => {
      const { casing } = metalBench(builder, own, rail);
      casing([-half - 0.02, top, 0], [half + 0.02, 0, HEAD[1] + off * 0.4]);
      if (make === 'roller') casing([-half, low - FOOT, off - 0.006], [half, low, off + 0.006]);
    });
    if (make === 'roller')
      within(into, of, own, builder => writeSheet(builder, [[-half, low, off], [half, low, off], [half, top, off], [-half, top, off]], [0, 0, 1], cloth)); // prettier-ignore
    if (make === 'slats') {
      const all = Math.max(2, Math.round((high + top) / (each * 0.85))),
        hung = Math.max(1, Math.round(all * drawn)), // those let down one by one; the others lie packed on the lower bar
        step = (high + top) / all,
        [rise, out] = [(Math.sin(tilt) * each) / 2, (Math.cos(tilt) * each) / 2],
        packed = (all - hung) * PACKED;
      low = top - hung * step - packed;
      const slat = (builder, y, up, ahead, tone) => {
        const slip = x => (y - top) * (1 + askew * (x / wide)) + top;
        writeSheet(builder, [[-half, slip(-half) - up, off + ahead], [half, slip(half) - up, off + ahead], [half, slip(half) + up, off - ahead], [-half, slip(-half) + up, off - ahead]], [0, Math.cos(tilt), Math.sin(tilt)], cloth, tone); // prettier-ignore
      };
      within(into, of === 'cloth' ? 'polished' : of, own, builder => {
        const thin = detail ? 3 : 1; // farther off, one broader slat for three
        for (let i = 0; i < hung; i += thin)
          slat(builder, top - (i + 0.5 * thin) * step, rise * thin, out * thin, 0.95 + 0.05 * ((i * 7 + seed) % 3));
        if (packed > 0.004)
          metalBench(builder, { ...own, detail: 2 }, color).casing([-half, low, off - each / 2], [half, low + packed, off + each / 2]);
        metalBench(builder, { ...own, detail: 2 }, rail).casing([-half, low - 0.012, off - each / 2], [half, low, off + each / 2]);
      });
    }
    if (make === 'strips') {
      const count = Math.max(2, Math.round(wide / (each * 0.88))),
        reach = Math.max(count * BUNCHED, wide * drawn),
        side = seed % 2 ? 1 : -1; // the side they are pushed to
      low = -high;
      within(into, of, own, builder => {
        for (let i = 0; i < count; i++) {
          const x = side * (half - ((i + 0.5) / count) * reach),
            [a, b] = [(Math.sin(tilt) * each) / 2, (Math.cos(tilt) * each) / 2];
          writeSheet(builder, [[x - a, low, off - b], [x + a, low, off + b], [x + a, top, off + b], [x - a, top, off - b]], [Math.cos(tilt), 0, -Math.sin(tilt)], cloth, 0.95 + 0.025 * (i % 3)); // prettier-ignore
        }
      });
    }
    if (chain && !detail)
      within(into, 'cloth', own, builder => {
        const x = half - 0.03,
          foot = -Math.min(high, 1.3);
        for (const [dx, dz] of make === 'slats' ? [[0, 0]] : [[0, -0.012], [0, 0.012]]) // prettier-ignore
          bentRod(builder, [[x + dx, top, off + 0.03 + dz], [x + dx, foot, off + 0.03 + dz]], { thick: 0.004, sides: 3 }, C(CORD)); // prettier-ignore
        // the cords slats are strung on
        if (make === 'slats') for (const u of [-0.32, 0.32]) bentRod(builder, [[u * wide, top, off + each / 2], [u * wide, low, off + each / 2]], { thick: 0.002, sides: 3, sunk: true }, C(CORD)); // prettier-ignore
      });
    return { foot: standAt(own, [0, low, off], wide) };
  },
);
