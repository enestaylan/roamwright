/**
 * The crown of what is worn on a head, as numbers and as a sheet of cloth laid on it: what caps of today (headwear-today.js) and what was worn
 * before them (headwear-of-old.js) are both made with.
 *
 * ```js
 * const shape = { half: [0.09, 0.106], middle: 0, top: 1.82, rim: () => 1.7, round: [0.6, 1] };
 * const brow = onCrown(shape, 0, 0); // the middle of its rim before the forehead: [x, y, z], metres on somebody 1.8 m high
 * ```
 *
 * @level part
 * @need a hat, a cap or a helmet of my own over a head
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { HEAD } from '../bodies/figure-bones.js';
import { addSheet } from './laid-sheet.js';
import { PART } from './sewn-lines.js';

const TAU = Math.PI * 2,
  FREE = 32000,
  AS_WORN = { hung: at => at }; // what is on the head is made where it is

/**
 * The crown of something worn on the head: round the head at a height between its rim and its top.
 * @typedef {object} Crown
 * @property {number[]} half Half its breadth and half its depth at the rim, metres.
 * @property {number} middle How far before the head's axis its middle lies.
 * @property {number} top The height of its top.
 * @property {function(number): number} rim The height of its rim at an angle from the front.
 * @property {number[]} round How it closes to the top: the powers of its breadth and of its height over a quarter turn.
 * @property {function(number, number): number} [full] How much wider it is at an angle and a share of the way up.
 */

/**
 * The same angle, -pi to pi.
 *
 * @param {number} a Radians.
 * @returns {number}
 */
export const turned = a => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/**
 * A point of a crown.
 *
 * @param {Crown} shape
 * @param {number} a The angle from the front, radians, towards x > 0.
 * @param {number} t The share of the way from the rim to its top.
 * @param {number} [off=0] How far outside it, metres.
 * @returns {number[]} [x, y, z], metres on somebody 1.8 m high.
 */
export function onCrown({ half, middle, top, rim, round, full }, a, t, off = 0) {
  const q = (t * Math.PI) / 2,
    wide = Math.cos(q) ** round[0] * (full ? full(turned(a), t) : 1),
    low = rim(a);
  return [
    Math.sin(a) * (half[0] * wide + off * Math.cos(q)),
    low + (top - low) * Math.sin(q) ** round[1] + off * Math.sin(q),
    middle + Math.cos(a) * (half[1] * wide + off * Math.cos(q)),
  ];
}

/**
 * Lays rows of points on the head, going with it.
 *
 * @param {import('../builder/builder.js').GB} made
 * @param {number[][][]} rows Lines of points [x, y, z] from the front round by x > 0, each running up.
 * @param {object} how The rest of `addSheet`'s words (laid-sheet.js): `round`, `colour`, `tag`, `lines`, `cut`.
 * @returns {void}
 */
export const onHead = (made, rows, how) => addSheet(made, AS_WORN, { rows, follows: () => [HEAD, 1], ...how });

/**
 * A crown as a sheet, its edge turned in.
 *
 * @param {object} kit `made`, the builder, and `low`, above 0 for the plainer form of one farther off (carried-today.js).
 * @param {Crown} shape
 * @param {object} own
 * @param {number[]} own.colour Linear.
 * @param {number} own.tag What it is made of (garment-tags.js).
 * @param {number} [own.panels=0] Of how many gores it is sewn.
 * @param {number} [own.off=0] How far outside the shape, metres.
 * @returns {void}
 */
export function crown({ made, low }, shape, { colour, tag, panels = 0, off = 0 }) {
  const around = low ? 12 : 48,
    up = low ? 4 : 11,
    rows = [];
  for (let i = 0; i < around; i++) {
    const a = (i / around) * TAU,
      inner = onCrown(shape, a, 0, -0.006);
    rows.push([
      [inner[0], inner[1] + 0.012, inner[2]],
      ...Array.from({ length: up + 1 }, (_, j) => onCrown(shape, a, Math.min(0.995, (j / up) ** 0.9), off)),
    ]);
  }
  onHead(made, rows, {
    round: true,
    colour: (_i, j) => (j ? colour : dim(colour, 0.4)),
    tag,
    lines: (i, j) => {
      // a gore is as broad as the crown is round there, and its seams meet at the top
      const apart = panels ? Math.abs((((i / around) * panels + 0.5) % 1) - 0.5) / panels : 1,
        t = Math.max(0, j - 1) / up;
      return [
        Math.round(t * 130),
        panels ? Math.round(apart * 560 * Math.cos((t * Math.PI) / 2)) : FREE,
        FREE,
        Math.round(rows[i][j][1] * 1000),
      ];
    },
    cut: [0, PART.collar, 14, 0],
  });
}
