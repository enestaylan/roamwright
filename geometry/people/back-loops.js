/**
 * The loops of a harness a hafted weapon is carried in on the back: each a sleeve of hide about the haft with a foot down to the back,
 * where a patch sews it on. They stay there when the weapon is drawn out of them.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { inFrame } from '../builder/assemble.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { rod } from '../shapes/rod.js';

const SHAPES = plainUnitShapes(),
  // metres: half a loop's length along the haft, its rims, how far off the haft and how thick it is, how broad its patch, and how far off
  // the back it can hold a haft
  LOOP = { half: 0.03, edge: 0.004, off: 0.002, thick: 0.008, patch: 0.13, most: 0.1 };

/**
 * Sews the loops on.
 * @param {object} into - The builder.
 * @param {import('three').Matrix4} frame - The weapon's as it lies: its grip's middle at 0, z along the haft, x towards the back.
 * @param {{ reach?: function(number, number, number, number): number }} trunk - The dressed trunk's measures (person-dress.js).
 * @param {object} o
 * @param {number[]} o.loops - How far along the haft each is, metres.
 * @param {number} o.gripRadius - The haft's.
 * @param {number[]} o.hide - Their colour, linear.
 * @param {number} o.bone - What moves them.
 * @param {number} o.detail
 */
function backLoops(into, frame, trunk, { loops, gripRadius, hide, bone, detail }) {
  const { elements: m } = frame,
    l = Math.hypot(m[8], m[9]) || 1,
    inner = gripRadius + LOOP.off,
    outer = inner + LOOP.thick,
    own = { at: frame, bone, detail };
  for (const at of loops) {
    const back = trunk.reach?.(m[13] + (m[9] / l) * at, -1, 1, m[12] + (m[8] / l) * at) ?? 0,
      foot = clamp(-(m[14] + m[10] * at) - back, gripRadius, LOOP.most) + LOOP.edge;
    if (!detail)
      inFrame(into, own, () => {
        into.add(SHAPES.box, hide, TRS(foot / 2, -outer, at, foot, 2 * outer, 1.7 * LOOP.half));
        into.add(SHAPES.box, hide, TRS(foot - LOOP.thick / 2, -LOOP.patch / 2, at, LOOP.thick, LOOP.patch, 3.4 * LOOP.half));
      });
    rod(into, own, [
      [at - LOOP.half, inner, inner, hide],
      [at - LOOP.half + LOOP.edge, outer, outer, hide],
      [at + LOOP.half - LOOP.edge, outer, outer, hide],
      [at + LOOP.half, inner, inner, hide],
    ]);
  }
}

export { backLoops };
