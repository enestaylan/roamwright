/**
 * Hooves: the horn that shoes each toe of a leg that stands on their tips, a cone cut flat by the ground.
 *
 * @level part
 * @module
 */
import { digitLines } from './limb-flesh.js';

// The cone from its crown to the ground: [how high, how far ahead of the toe's end, how thick], in thicknesses of the toe. It goes on into the ground, which cuts it.
const CONE = [
  [2.05, -0.5, 1.12],
  [1.1, -0.12, 1.32],
  [-0.1, 0.22, 1.55],
];
const CROWN = 2.1; // toes high: where the horn begins under the hair

/**
 * Shoes the toes of one leg.
 *
 * @param {import('./creature-shape.js').CreatureShape} shape What the leg is a part of.
 * @param {import('./limbed-landmarks.js').LimbedLimb} limb The leg, in metres, its toes on the ground.
 * @param {number} horn The horn's color, `0xrrggbb`.
 */
function hoof(shape, limb, horn) {
  const thick = limb.digits.thick,
    bone = limb.name + 'Digits' + (limb.single ? '' : 'R');
  for (const line of digitLines(limb)) {
    const [x, , z] = line.at(-1);
    shape.flesh.push({
      points: CONE.map(([up, ahead, wide]) => [x, up * thick, z + (ahead - 0.4) * thick, wide * thick]),
      bone,
      k: 0.25 * thick,
      ...(limb.digits.count > 1 && { flat: 0.8 }),
    });
    shape.hooves.push({ at: [x, z - 0.4 * thick], high: CROWN * thick, reach: 3.2 * thick, horn });
  }
}

export { hoof };
