/**
 * A banner in the hand of whoever carries its pole, torn from the outer edge back: bands of cloth sewn one under the other, each ending where it gave way. Built onto a
 * figure that is being made and holds a spear or a staff, from `worn` of `createFigureBuilder` (figure-body.js). A whole flag on a pole of its own is `flag`
 * (geometry/props/hanging-parts.js).
 *
 * ```js
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { tornBanner } from 'roamwright/geometry/people/torn-banner.js';
 *
 * const { buildBody } = createFigureBuilder({ worn: figure => figure.L.item && tornBanner(figure, { bands: [0x6b2a24, 0xb8a98a] }) });
 * const bearer = buildBody({ garb: 'leather', item: 'spear' }, 6, 0);
 * ```
 *
 * @level part
 * @need a torn banner on the spear somebody carries
 * @module
 */
import { heldAt } from '../../motion/people/hand-grasp.js';
import { ITEM_R } from '../bodies/figure-bones.js';
import { paint } from '../builder/stuff.js';
import { triangle } from '../shapes/sculpt.js';

/** The cloth where it is measured from the pole outward: [how far out, how far along the pole from the hand its upper edge is, and its lower]. */
const CLOTH = [
  [0, 1.09, 0.51],
  [0.21, 1.07, 0.52],
  [0.46, 1.04, 0.5],
  [0.67, 1.02, 0.47],
];

/**
 * Builds it.
 *
 * @param {object} figure The figure being made: its `body`, `sx`, how far out its arms hang, and the `tool` it holds, whose pole the cloth is on.
 * @param {object} [options]
 * @param {Array<import('../builder/stuff.js').Stuff>} [options.bands] The colours of its bands, from the upper edge down: as many as there are bands.
 * @param {number[][]} [options.cloth] Its form, metres: rows from the pole outward, each `[out, top, foot]`.
 * @param {number} [options.torn] How far back a band's lower corner has torn at the outer edge,
 * @param {number} [options.tongue] and how much farther every other band still reaches.
 * @param {{ deep: number, close: number }} [options.wave] How far it waves to the side (metres), and how close its waves are (radians a metre).
 * @param {number} [options.off] How far off the pole's middle it hangs.
 */
export function tornBanner(
  figure,
  {
    bands = [0x675647, 0x8c795a, 0x714d43],
    cloth = CLOTH,
    torn = 0.14,
    tongue = 0.06,
    wave = { deep: 0.064, close: 11 },
    off = 0.004,
  } = {},
) {
  const { body, sx, tool } = figure,
    [x, y] = heldAt(sx, 1, tool.hold.r),
    colours = bands.map(band => paint(body, band)),
    many = colours.length;
  for (const side of [-1, 1]) {
    const point = (out, along) => [x - out, y + wave.deep * Math.sin(out * wave.close), off + along, 0, side, 0];
    for (let i = 1; i < cloth.length; i++) {
      const [before, beforeTop, beforeFoot] = cloth[i - 1],
        [out, top, foot] = cloth[i],
        atEdge = i === cloth.length - 1 ? 1 : 0;
      for (let band = 0; band < many; band++) {
        const from = band / many,
          to = (band + 1) / many,
          near = point(before, beforeTop + (beforeFoot - beforeTop) * from),
          under = point(before, beforeTop + (beforeFoot - beforeTop) * to),
          tip = point(out + atEdge * tongue * (band % 2), top + (foot - top) * from);
        triangle(body, near, under, tip, colours[band], ITEM_R);
        triangle(body, under, tip, point(out - atEdge * torn, top + (foot - top) * to), colours[band], ITEM_R);
      }
    }
  }
}
