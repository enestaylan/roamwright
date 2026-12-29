/**
 * What people do at their work with their hands, kneeling, sitting on the ground or standing: a caulker who drives oakum into a seam, a fisherman who mends his
 * net, one who stirs a pot. A world tells of them once, and then any row of its people `does` them by name.
 *
 * ```js
 * import { tellTrades } from 'roamwright/motion/people/trade-movements.js';
 *
 * tellTrades(); // before `createWorld`
 * // people: { list: [{ x: 4, z: 2, rot: 1.6, does: 'caulk' }, { x: 9, z: 2, does: 'mend' }] }
 * ```
 *
 * @level part
 * @need people at work with their hands: hammering at a boat, mending a net, stirring a pot
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { defineKind } from '../../runtime/kinds/kinds.js';
import { groundPose, kneelPose } from '../walking/body-poses.js';

const BLOWS = 1.35, // of the mallet, in a second
  BOUT = { of: 11, rests: 0.28 }, // seconds of one bout, and the share of it in which he looks at what he has done
  STITCH = 2.1, // seconds from one mesh to the next
  STIR = 2.6; // and once round the pot

// How far a blow has gone: slowly up, 1 at the top, and down at once.
const swing = beat => (beat < 0.72 ? sstep(0, 0.72, beat) : 1 - sstep(0.72, 0.9, beat));

/** The movements by their names, rows of the kind `movement`. */
export const TRADE_MOVEMENTS = Object.freeze({
  caulk: {
    title: 'Kneels and drives oakum into a seam with a mallet',
    pose(body, { t, own, rest, shift }) {
      kneelPose(body, rest, shift);
      const { left, right, head } = body,
        time = t + own * BOUT.of,
        works = 1 - sstep(1 - BOUT.rests, 1 - BOUT.rests * 0.8, (time / BOUT.of) % 1) * (1 - sstep(0.94, 1, (time / BOUT.of) % 1)),
        up = swing((time * BLOWS) % 1) * works;
      left.upper.rotation.set(-1.12, 0, -0.16);
      left.fore.rotation.x = -0.5;
      left.hand.rotation.set(0.1, 0, 0);
      right.upper.rotation.set(-0.72 - 0.5 * up, 0, 0.1 + 0.24 * up);
      right.fore.rotation.x = -0.86 - 0.7 * up;
      right.hand.rotation.set(-0.12 + 0.3 * up, 0, 0);
      head.rotation.set(0.24 + 0.1 * (1 - works), -0.12 + 0.06 * shift, 0);
    },
  },
  mend: {
    title: 'Sits on the ground and mends a net',
    pose(body, { t, own, rest, shift }) {
      groundPose(body, rest, shift);
      const { left, right, head } = body,
        stitch = ((t + own * 7) / STITCH) % 1,
        [draws, through] = [sstep(0.35, 0.75, stitch) * (1 - sstep(0.85, 1, stitch)), Math.sin(stitch * Math.PI * 2)];
      left.upper.rotation.set(-0.74, 0, -0.3);
      left.fore.rotation.x = -1.02;
      left.hand.rotation.set(-0.1, 0.2, 0);
      right.upper.rotation.set(-0.72 - 0.12 * draws, 0, 0.3 - 0.52 * draws);
      right.fore.rotation.x = -1.06 - 0.42 * draws;
      right.hand.rotation.set(0.1 * through, -0.2, 0);
      head.rotation.set(0.42 + 0.04 * rest, 0.07 * shift, 0);
    },
  },
  stir: {
    title: 'Stands and stirs a pot',
    pose({ root, chest, head, left, right }, { t, own, rest, shift }) {
      const round = ((t + own * STIR) / STIR) * Math.PI * 2;
      root.rotation.set(0.1, 0, 0);
      chest.rotation.set(0.14 + 0.02 * Math.cos(round), 0.05 * Math.sin(round), 0);
      head.rotation.set(0.24, 0.1 * shift, 0);
      right.upper.rotation.set(-0.78 + 0.12 * Math.cos(round), 0, 0.02 + 0.12 * Math.sin(round));
      right.fore.rotation.x = -0.62 + 0.14 * Math.cos(round);
      left.upper.rotation.set(-0.1 + 0.02 * rest, 0, -0.16);
      left.fore.rotation.x = -0.5;
    },
  },
});

/**
 * Tells a world of them.
 *
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list, where a page has more than one world.
 */
export function tellTrades({ kinds } = {}) {
  for (const [name, row] of Object.entries(TRADE_MOVEMENTS))
    defineKind('movement', name, row, { ...(kinds && { list: kinds }), replace: true });
}
