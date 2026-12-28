/**
 * The heavy heads of weapons: a mace's flanges, a ball with its spikes, and the slack chain a flail's ball hangs on. Each stands on a haft's
 * top (tool-parts.js).
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { flangedHead } from 'roamwright/geometry/props/mace-parts.js';
 * import { haft } from 'roamwright/geometry/props/tool-parts.js';
 *
 * const into = new GeometryBuilder();
 * flangedHead(into, { at: haft(into, { ahead: 0.5 }).top.at }); // on the top of a haft half a metre ahead
 * ```
 *
 * @level part
 * @need a mace, a flail, or a ball on a chain
 * @module
 */
import { IcosahedronGeometry, Matrix4 } from 'three';
import { definePart, inFrame, jointAt } from '../builder/assemble.js';
import { TRS, plainUnitShapes } from '../builder/primitives.js';
import { paint } from '../builder/stuff.js';

const SHAPES = plainUnitShapes(),
  STEEL = 0xc3cbc8,
  METAL = 0x7b7f86,
  FAR_BALL = new IcosahedronGeometry(0.5, 0),
  ballAt = detail => (detail ? FAR_BALL : SHAPES.sph);

/** A mace's head: a ball with `flanges` of iron standing out of it, `wide` across them. Joints: `top`. */
export const flangedHead = definePart('flangedHead', { wide: [0.19, 0.03, 0.6, 'm'], flanges: [8, 2, 16], steel: [STEEL] }, (into, own) => {
  const { wide, steel, detail } = own,
    flanges = detail ? Math.min(own.flanges, 4) : own.flanges,
    color = paint(into, steel);
  inFrame(into, own, () => {
    into.add(ballAt(detail), color, TRS(0, 0, 0, wide * 0.63, wide * 0.63, wide * 1.05));
    // each blade of iron goes through the middle, and makes two flanges
    for (let i = 0; i < flanges / 2; i++) {
      const roll = (i * 2 * Math.PI) / flanges;
      into.add(SHAPES.box, color, TRS((Math.sin(roll) * wide) / 2, (-Math.cos(roll) * wide) / 2, 0, 0.018, wide, wide * 0.74, 0, 0, roll));
    }
  });
  return { top: jointAt(own, wide * 0.53) };
});

/** Links of a chain that hangs, folding, from a haft's top while it is at rest: `links` of them. Joints: `end`. */
export const slackChain = definePart('slackChain', { links: [7, 1, 40], metal: [METAL] }, (into, own) => {
  const { links, metal, detail } = own,
    link = ballAt(detail),
    color = paint(into, metal);
  inFrame(into, own, () => {
    for (let i = 0; i < links; i++)
      for (const side of [-1, 1]) into.add(link, color, TRS(side * (i % 2 ? 0.004 : 0.01), -0.022 * i, 0.009 * i, 0.008, 0.032, 0.012));
  });
  return { end: jointAt(own, 0.061 * (links / 7), 0, 0, new Matrix4().makeTranslation(0, -0.173 * (links / 7), 0)) };
});

/** A ball of iron with `spikes` round it. */
export const spikedBall = definePart(
  'spikedBall',
  { wide: [0.092, 0.02, 0.4, 'm'], spikes: [6, 0, 24], metal: [METAL], steel: [STEEL] },
  (into, own) => {
    const { wide, spikes, metal, steel, detail } = own,
      out = wide * 0.4457;
    inFrame(into, own, () => {
      into.add(ballAt(detail), paint(into, metal), TRS(0, 0, 0, wide, wide * 1.065, wide));
      if (detail) return; // its spikes are two centimetres long
      const points = paint(into, steel);
      for (let i = 0; i < spikes; i++) {
        const turn = (i * 2 * Math.PI) / spikes;
        into.add(SHAPES.cone6, points, TRS(-out * Math.sin(turn), out * Math.cos(turn), 0, 0.017, 0.025, 0.017, 0, 0, turn));
      }
    });
    return {};
  },
);
