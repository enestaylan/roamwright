/**
 * Lights in the sockets of a dried face or a bare skull, instead of eyes: embers, stones, candle flames. Built onto a figure that is being made, from `worn` of
 * `createFigureBuilder` (figure-body.js).
 *
 * ```js
 * import { eyeEmbers } from 'roamwright/geometry/people/eye-embers.js';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 *
 * const { buildBody } = createFigureBuilder({ worn: figure => eyeEmbers(figure, { colour: 0x9fd6ff }) });
 * const wight = buildBody({ skull: 1, garb: 'robe' }, 9, 0);
 * ```
 *
 * @level part
 * @need embers or stones for eyes
 * @module
 */
import { HEAD } from '../bodies/figure-bones.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';
import { aimedFrame } from '../builder/aimed-frame.js';
import { part } from './figure-gear.js';

/**
 * Builds them.
 *
 * @param {object} figure The figure being made: its `body`, and `HY`, how high its head stands.
 * @param {object} [options]
 * @param {import('../builder/stuff.js').Stuff} [options.colour]
 * @param {number[]} [options.at] Where the right one is, metres from the middle of the head: aside, up, forward.
 * @param {number[]} [options.size] How wide, high and deep each is.
 */
export function eyeEmbers(figure, { colour = 0xd49141, at = [0.031, -0.001, 0.083], size = [0.016, 0.012, 0.014] } = {}) {
  const { body, HY: headHeight } = figure,
    head = part(body, HEAD, aimedFrame([0, headHeight, 0], [0, 0, 1], [1, 0, 0]));
  for (const side of [-1, 1]) head.add(plainUnitShapes().sph, paint(body, colour), TRS(side * at[0], at[1], at[2], ...size));
}
